import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import type { AccentKey, AudioRecord, OfflineInfo, Playlist, SourceType, Track } from '../types/music'
import { deleteAudio, getAllAudio, getAllPlaylists, getMeta, putAudio, putPlaylist, deletePlaylist as dbDeletePlaylist, setMeta, clearAllAudio } from '../lib/db'
import { base64ToBlob, STARTER_TRACK_META, STARTER_TRACKS } from '../data/starterTracks'
import { makeCoverDataUri } from '../data/covers'
import { enrichTracks, parsedToTracks } from '../lib/parser'
import { downloadTrackToDevice } from '../lib/audioOps'
import { readAudioFileMeta } from '../lib/id3'
import { makeAudioKey, textScore, uid } from '../lib/utils'

const SAMPLE_PLAYLIST_TEXT = `Midnight City - M83
Nightcall - Kavinsky
Intro - The xx
Instant Crush - Daft Punk
Starboy - The Weeknd
Blinding Lights - The Weeknd
Electric Feel - MGMT
Tongue Tied - Grouplove
Dreams Tonite - Alvvays
A-Punk - Vampire Weekend`

interface LibraryCtxValue {
  ready: boolean
  playlists: Playlist[]
  savedTracks: Track[]
  offlineMap: Record<string, OfflineInfo>
  storageInfo: { usage: number; quota: number }
  persistGranted: boolean | null
  getCoverUrl: (track: Pick<Track, 'title' | 'artist' | 'artworkUrl' | 'audioKey'>) => string
  createPlaylist: (input: { name: string; source?: SourceType; sourceUrl?: string; accent?: AccentKey; coverUrl?: string; description?: string; tracks?: Track[] }) => Promise<Playlist>
  updatePlaylist: (p: Playlist) => Promise<void>
  addTracksToPlaylist: (playlistId: string, tracks: Track[]) => Promise<{ added: number; skipped: number }>
  removeTrackFromPlaylist: (playlistId: string, trackId: string) => Promise<void>
  moveTrack: (playlistId: string, trackId: string, direction: -1 | 1) => Promise<void>
  renamePlaylist: (playlistId: string, name: string) => Promise<void>
  setPlaylistAccent: (playlistId: string, accent: AccentKey) => Promise<void>
  deletePlaylistById: (playlistId: string) => Promise<void>
  attachFileToTrack: (track: Track, file: File) => Promise<void>
  createPlaylistFromFiles: (files: File[], name?: string, accent?: AccentKey) => Promise<Playlist>
  importAudioFilesIntoPlaylist: (playlistId: string | null, files: File[], newPlaylistName?: string) => Promise<{ matched: number; added: number; playlist: Playlist }>
  enrichPlaylist: (playlistId: string, onProgress?: (done: number, total: number) => void) => Promise<void>
  downloadForOffline: (track: Track, mode: 'preview' | 'stream', targetAudioKey?: string, signal?: AbortSignal) => Promise<AudioRecord>
  removeOfflineAudio: (audioKey: string) => Promise<void>
  clearDownloadedAudio: () => Promise<void>
  persistStorage: () => Promise<boolean>
}

const LibraryCtx = createContext<LibraryCtxValue | null>(null)

interface BootResult {
  playlists: Playlist[]
  savedTracks: Track[]
  audioRecords: AudioRecord[]
  justSeeded: boolean
}

let bootSingleton: Promise<BootResult> | null = null

function runBoot(): Promise<BootResult> {
  if (bootSingleton) return bootSingleton
  bootSingleton = (async () => {
    let playlists = await getAllPlaylists()
    const seeded = await getMeta<boolean>('seededV1')
    let savedTracks = (await getMeta<Track[]>('savedTracks')) ?? []
    let justSeeded = false

    if (!seeded) {
      justSeeded = true
      const audioMods = await Promise.all([
        import('../data/track_neon'),
        import('../data/track_dust'),
        import('../data/track_current'),
        import('../data/track_glass'),
      ])
      const b64List = audioMods.map(m => m.TRACK_B64)
      for (let i = 0; i < STARTER_TRACK_META.length; i++) {
        const def = STARTER_TRACK_META[i]
        const blob = base64ToBlob(b64List[i], 'audio/mpeg')
        const coverSvg = STARTER_TRACKS[i].artworkUrl ?? ''
        const coverRes = coverSvg.startsWith('data:') ? await fetch(coverSvg).then(r => r.blob()).catch(() => undefined) : undefined
        await putAudio({
          audioKey: `original-${def.kind}`,
          blob,
          mime: 'audio/mpeg',
          size: blob.size,
          kind: 'original',
          duration: def.durationSec,
          coverBlob: coverRes,
          updatedAt: Date.now(),
        })
      }
      const starterPlaylist: Playlist = {
        id: 'pl_crate_originals',
        name: 'Crate Originals',
        description: 'Four original tracks produced exclusively for Crate. Already stored on this device — works offline with zero ads.',
        source: 'originals',
        accent: 'acid',
        coverUrl: STARTER_TRACKS[0].artworkUrl,
        createdAt: Date.now() - 2000,
        updatedAt: Date.now(),
        tracks: STARTER_TRACKS,
      }
      const sampleTracks = parsedToTracks(
        SAMPLE_PLAYLIST_TEXT.split('\n').map(l => {
          const [title, artist] = l.split(' - ')
          return { title, artist }
        }),
        'spotify',
      )
      const samplePlaylist: Playlist = {
        id: 'pl_sample_nightdrive',
        name: 'Midnight Drive — Sample Import',
        description: 'A sample playlist from a streaming app. Download previews offline, match your own MP3s, or find full indie versions.',
        source: 'spotify',
        sourceUrl: 'https://open.spotify.com/',
        accent: 'tangerine',
        createdAt: Date.now() - 1000,
        updatedAt: Date.now(),
        tracks: sampleTracks,
      }
      await putPlaylist(starterPlaylist)
      await putPlaylist(samplePlaylist)
      await setMeta('seededV1', true)
      savedTracks = [...STARTER_TRACKS]
      await setMeta('savedTracks', savedTracks)
      playlists = await getAllPlaylists()
    }

    const audioRecords = await getAllAudio()
    return { playlists, savedTracks, audioRecords, justSeeded }
  })()
  return bootSingleton
}

export function LibraryProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false)
  const [playlists, setPlaylists] = useState<Playlist[]>([])
  const [savedTracks, setSavedTracks] = useState<Track[]>([])
  const [offlineMap, setOfflineMap] = useState<Record<string, OfflineInfo>>({})
  const [storageInfo, setStorageInfo] = useState({ usage: 0, quota: 0 })
  const [persistGranted, setPersistGranted] = useState<boolean | null>(null)
  const coverUrlCache = useRef(new Map<string, { stamp: number; url: string }>())
  const playlistsRef = useRef<Playlist[]>([])
  playlistsRef.current = playlists
  const savedRef = useRef<Track[]>([])
  savedRef.current = savedTracks

  const rebuildOffline = useCallback((records: AudioRecord[]) => {
    const next: Record<string, OfflineInfo> = {}
    const liveKeys = new Set(records.map(r => r.audioKey))
    for (const [k, entry] of coverUrlCache.current.entries()) {
      if (!liveKeys.has(k)) {
        URL.revokeObjectURL(entry.url)
        coverUrlCache.current.delete(k)
      }
    }
    for (const r of records) {
      let coverUrl = r.coverBlob ? coverUrlCache.current.get(r.audioKey)?.url : undefined
      if (r.coverBlob) {
        const cached = coverUrlCache.current.get(r.audioKey)
        if (!cached || cached.stamp !== r.updatedAt) {
          if (cached) URL.revokeObjectURL(cached.url)
          coverUrl = URL.createObjectURL(r.coverBlob)
          coverUrlCache.current.set(r.audioKey, { stamp: r.updatedAt, url: coverUrl })
        } else {
          coverUrl = cached.url
        }
      }
      next[r.audioKey] = { kind: r.kind, size: r.size, duration: r.duration, coverUrl }
    }
    setOfflineMap(next)
    if (navigator.storage?.estimate) {
      navigator.storage.estimate().then(est => setStorageInfo({ usage: est.usage ?? 0, quota: est.quota ?? 0 })).catch(() => {})
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    runBoot().then(res => {
      if (cancelled) return
      setPlaylists(res.playlists)
      setSavedTracks(res.savedTracks)
      rebuildOffline(res.audioRecords)
      setReady(true)
      if (navigator.storage?.persisted) navigator.storage.persisted().then(setPersistGranted).catch(() => {})

      // Background enrichment for the sample imported playlist so artwork & previews appear.
      const sample = res.playlists.find(p => p.id === 'pl_sample_nightdrive')
      if (res.justSeeded && sample && sample.tracks.every(t => !t.artworkUrl)) {
        enrichTracks(sample.tracks).then(enriched => {
          if (cancelled) return
          const updated = { ...sample, tracks: enriched, updatedAt: Date.now() }
          putPlaylist(updated).then(() => {
            setPlaylists(prev => prev.map(p => p.id === updated.id ? updated : p))
          }).catch(() => {})
        }).catch(() => {})
      }
    }).catch(err => {
      console.error(err)
      setReady(true)
    })
    return () => { cancelled = true }
  }, [rebuildOffline])

  const upsertSavedTracks = useCallback(async (tracks: Track[]) => {
    const map = new Map(savedRef.current.map(t => [t.audioKey, t]))
    for (const t of tracks) map.set(t.audioKey, { ...map.get(t.audioKey), ...t })
    const next = Array.from(map.values())
    savedRef.current = next
    setSavedTracks(next)
    await setMeta('savedTracks', next)
  }, [])

  const refreshAudioState = useCallback(async () => {
    const records = await getAllAudio()
    rebuildOffline(records)
  }, [rebuildOffline])

  const getCoverUrl = useCallback((track: Pick<Track, 'title' | 'artist' | 'artworkUrl' | 'audioKey'>) => {
    return offlineMap[track.audioKey]?.coverUrl || track.artworkUrl || makeCoverDataUri(track.title, track.artist)
  }, [offlineMap])

  const createPlaylist: LibraryCtxValue['createPlaylist'] = useCallback(async input => {
    const now = Date.now()
    const p: Playlist = {
      id: uid('pl'),
      name: input.name.trim() || 'Untitled Playlist',
      description: input.description,
      source: input.source ?? 'text',
      sourceUrl: input.sourceUrl,
      accent: input.accent ?? 'acid',
      coverUrl: input.coverUrl,
      createdAt: now,
      updatedAt: now,
      tracks: input.tracks ?? [],
    }
    await putPlaylist(p)
    setPlaylists(prev => [p, ...prev])
    return p
  }, [])

  const updatePlaylist = useCallback(async (p: Playlist) => {
    const updated = { ...p, updatedAt: Date.now() }
    await putPlaylist(updated)
    setPlaylists(prev => prev.map(x => x.id === updated.id ? updated : x))
  }, [])

  const addTracksToPlaylist = useCallback(async (playlistId: string, tracks: Track[]) => {
    const target = playlistsRef.current.find(p => p.id === playlistId)
    if (!target) return { added: 0, skipped: 0 }
    const existing = new Set(target.tracks.map(t => t.audioKey))
    const fresh: Track[] = []
    let skipped = 0
    for (const t of tracks) {
      const key = t.audioKey || makeAudioKey(t.title, t.artist)
      if (existing.has(key)) { skipped++; continue }
      existing.add(key)
      fresh.push({ ...t, id: uid('t'), audioKey: key })
    }
    const updated: Playlist = { ...target, tracks: [...target.tracks, ...fresh], updatedAt: Date.now() }
    await putPlaylist(updated)
    setPlaylists(prev => prev.map(p => p.id === playlistId ? updated : p))
    return { added: fresh.length, skipped }
  }, [])

  const removeTrackFromPlaylist = useCallback(async (playlistId: string, trackId: string) => {
    const target = playlistsRef.current.find(p => p.id === playlistId)
    if (!target) return
    const updated: Playlist = { ...target, tracks: target.tracks.filter(t => t.id !== trackId), updatedAt: Date.now() }
    await putPlaylist(updated)
    setPlaylists(prev => prev.map(p => p.id === playlistId ? updated : p))
  }, [])

  const moveTrack = useCallback(async (playlistId: string, trackId: string, direction: -1 | 1) => {
    const target = playlistsRef.current.find(p => p.id === playlistId)
    if (!target) return
    const idx = target.tracks.findIndex(t => t.id === trackId)
    const to = idx + direction
    if (idx < 0 || to < 0 || to >= target.tracks.length) return
    const tracks = [...target.tracks]
    const [item] = tracks.splice(idx, 1)
    tracks.splice(to, 0, item)
    const updated: Playlist = { ...target, tracks, updatedAt: Date.now() }
    await putPlaylist(updated)
    setPlaylists(prev => prev.map(p => p.id === playlistId ? updated : p))
  }, [])

  const renamePlaylist = useCallback(async (playlistId: string, name: string) => {
    const target = playlistsRef.current.find(p => p.id === playlistId)
    if (!target || !name.trim()) return
    await updatePlaylist({ ...target, name: name.trim() })
  }, [updatePlaylist])

  const setPlaylistAccent = useCallback(async (playlistId: string, accent: AccentKey) => {
    const target = playlistsRef.current.find(p => p.id === playlistId)
    if (!target) return
    await updatePlaylist({ ...target, accent })
  }, [updatePlaylist])

  const deletePlaylistById = useCallback(async (playlistId: string) => {
    await dbDeletePlaylist(playlistId)
    setPlaylists(prev => prev.filter(p => p.id !== playlistId))
  }, [])

  const attachFileToTrack = useCallback(async (track: Track, file: File) => {
    const meta = await readAudioFileMeta(file)
    const rec: AudioRecord = {
      audioKey: track.audioKey,
      blob: file,
      mime: file.type || 'audio/mpeg',
      size: file.size,
      kind: 'file',
      duration: meta.durationSec,
      coverBlob: meta.coverBlob,
      updatedAt: Date.now(),
    }
    await putAudio(rec)
    const patch: Partial<Track> = { durationSec: meta.durationSec ?? track.durationSec, artworkUrl: track.artworkUrl }
    const updatedPlaylists = playlistsRef.current.map(p => {
      if (!p.tracks.some(t => t.audioKey === track.audioKey)) return p
      const np: Playlist = { ...p, tracks: p.tracks.map(t => t.audioKey === track.audioKey ? { ...t, ...patch, artist: t.artist === 'Unknown Artist' || t.artist === 'Your music' ? meta.artist : t.artist } : t), updatedAt: Date.now() }
      putPlaylist(np).catch(() => {})
      return np
    })
    setPlaylists(updatedPlaylists)
    await upsertSavedTracks(updatedPlaylists.flatMap(p => p.tracks.filter(t => t.audioKey === track.audioKey)).concat([{ ...track, ...patch }]))
    await refreshAudioState()
  }, [refreshAudioState, upsertSavedTracks])

  const createPlaylistFromFiles = useCallback(async (files: File[], name?: string, accent: AccentKey = 'mustard') => {
    const tracks: Track[] = []
    for (const file of files) {
      const meta = await readAudioFileMeta(file)
      const audioKey = uid('file')
      const rec: AudioRecord = {
        audioKey,
        blob: file,
        mime: file.type || 'audio/mpeg',
        size: file.size,
        kind: 'file',
        duration: meta.durationSec,
        coverBlob: meta.coverBlob,
        updatedAt: Date.now(),
      }
      await putAudio(rec)
      tracks.push({
        id: uid('t'),
        audioKey,
        title: meta.title,
        artist: meta.artist,
        album: meta.album,
        durationSec: meta.durationSec,
        source: 'local',
        addedAt: Date.now(),
      })
    }
    const playlist = await createPlaylist({
      name: name?.trim() || `My Audio Files (${tracks.length})`,
      source: 'local',
      accent,
      description: 'Audio files stored directly in this browser for offline playback.',
      tracks,
    })
    await upsertSavedTracks(tracks)
    await refreshAudioState()
    return playlist
  }, [createPlaylist, refreshAudioState, upsertSavedTracks])

  const downloadForOffline = useCallback(async (track: Track, mode: 'preview' | 'stream', targetAudioKey?: string, signal?: AbortSignal) => {
    const savedKey = targetAudioKey ?? track.audioKey
    const rec = await downloadTrackToDevice(track, mode, savedKey, signal)
    const metaTrack: Track = {
      ...track,
      id: uid('saved'),
      audioKey: savedKey,
      durationSec: mode === 'stream' ? (rec.duration ?? track.durationSec) : track.durationSec,
      source: track.source === 'originals' ? 'originals' : track.source,
    }
    if (targetAudioKey) {
      const updatedPlaylists = playlistsRef.current.map(p => {
        if (!p.tracks.some(t => t.audioKey === savedKey)) return p
        const np: Playlist = { ...p, tracks: p.tracks.map(t => t.audioKey === savedKey ? { ...t, durationSec: rec.duration ?? t.durationSec } : t), updatedAt: Date.now() }
        putPlaylist(np).catch(() => {})
        return np
      })
      setPlaylists(updatedPlaylists)
      const fromPlaylist = updatedPlaylists.flatMap(p => p.tracks.find(t => t.audioKey === savedKey)).find(Boolean)
      await upsertSavedTracks(fromPlaylist ? [fromPlaylist] : [metaTrack])
    } else {
      await upsertSavedTracks([metaTrack])
    }
    await refreshAudioState()
    return rec
  }, [refreshAudioState, upsertSavedTracks])

  const removeOfflineAudio = useCallback(async (audioKey: string) => {
    await deleteAudio(audioKey)
    await refreshAudioState()
  }, [refreshAudioState])

  const clearDownloadedAudio = useCallback(async () => {
    // Remove non-original audio records; built-in originals remain available for a guaranteed offline demo.
    const all = await getAllAudio()
    for (const r of all) {
      if (r.kind !== 'original') await deleteAudio(r.audioKey)
    }
    if (all.length > 0 && all.every(r => r.kind === 'original')) {
      // nothing else to clear
    } else {
      // ensure IndexedDB store compacted by no-op
    }
    await refreshAudioState()
  }, [refreshAudioState])

  const persistStorage = useCallback(async () => {
    if (!navigator.storage?.persist) return false
    try {
      const ok = await navigator.storage.persist()
      setPersistGranted(ok)
      return ok
    } catch {
      return false
    }
  }, [])

  const importAudioFilesIntoPlaylist = useCallback(async (playlistId: string | null, files: File[], newPlaylistName?: string) => {
    let target: Playlist | undefined = playlistId ? playlistsRef.current.find(p => p.id === playlistId) : undefined
    if (!target) {
      target = await createPlaylist({ name: newPlaylistName?.trim() || `My Audio Files (${files.length})`, source: 'local', accent: 'mustard', description: 'Audio files stored directly in this browser for offline playback.' })
    }
    const tracks = [...target.tracks]
    let matched = 0
    let added = 0
    const usedIdx = new Set<number>()
    const newTracks: Track[] = []

    for (const file of files) {
      const meta = await readAudioFileMeta(file)
      let bestIdx = -1
      let bestScore = 0
      tracks.forEach((t, idx) => {
        if (usedIdx.has(idx) || offlineAudioKeysForRef.current.has(t.audioKey)) return
        const ts = textScore(meta.title, t.title)
        const as = textScore(meta.artist, t.artist)
        const score = ts * 0.7 + as * 0.3
        if (score > bestScore) { bestScore = score; bestIdx = idx }
      })

      if (bestIdx >= 0 && bestScore >= 0.42) {
        const t = tracks[bestIdx]
        usedIdx.add(bestIdx)
        const rec: AudioRecord = { audioKey: t.audioKey, blob: file, mime: file.type || 'audio/mpeg', size: file.size, kind: 'file', duration: meta.durationSec, coverBlob: meta.coverBlob, updatedAt: Date.now() }
        await putAudio(rec)
        tracks[bestIdx] = { ...t, durationSec: meta.durationSec ?? t.durationSec, artist: t.artist === 'Unknown Artist' ? meta.artist : t.artist }
        matched++
      } else {
        const audioKey = uid('file')
        const rec: AudioRecord = { audioKey, blob: file, mime: file.type || 'audio/mpeg', size: file.size, kind: 'file', duration: meta.durationSec, coverBlob: meta.coverBlob, updatedAt: Date.now() }
        await putAudio(rec)
        const nt: Track = { id: uid('t'), audioKey, title: meta.title, artist: meta.artist, album: meta.album, durationSec: meta.durationSec, source: 'local', addedAt: Date.now() }
        tracks.push(nt)
        newTracks.push(nt)
        added++
      }
    }

    const updated: Playlist = { ...target, tracks, updatedAt: Date.now() }
    await putPlaylist(updated)
    setPlaylists(prev => prev.map(p => p.id === updated.id ? updated : p))
    await upsertSavedTracks(tracks)
    await refreshAudioState()
    return { matched, added, playlist: updated }
  }, [createPlaylist, refreshAudioState, upsertSavedTracks])

  const offlineAudioKeysForRef = useRef<Set<string>>(new Set())
  useEffect(() => {
    offlineAudioKeysForRef.current = new Set(Object.keys(offlineMap))
  }, [offlineMap])

  const enrichPlaylist = useCallback(async (playlistId: string, onProgress?: (done: number, total: number) => void) => {
    const allBefore = await getAllPlaylists()
    const target = allBefore.find(p => p.id === playlistId)
    if (!target) return
    const enriched = await enrichTracks(target.tracks, onProgress)
    const enrichedById = new Map(enriched.map(t => [t.id, t]))
    const allAfter = await getAllPlaylists()
    const latest = allAfter.find(p => p.id === playlistId)
    if (!latest) return
    const mergedTracks = latest.tracks.map(t => enrichedById.get(t.id) ?? t)
    const updated: Playlist = { ...latest, tracks: mergedTracks, updatedAt: Date.now() }
    await putPlaylist(updated)
    setPlaylists(prev => prev.map(p => p.id === playlistId ? updated : p))
  }, [])

  // Keep clearAllAudio imported usage available for full reset path
  void clearAllAudio

  const value = useMemo<LibraryCtxValue>(() => ({
    ready, playlists, savedTracks, offlineMap, storageInfo, persistGranted,
    getCoverUrl, createPlaylist, updatePlaylist, addTracksToPlaylist, removeTrackFromPlaylist,
    moveTrack, renamePlaylist, setPlaylistAccent, deletePlaylistById, attachFileToTrack,
    createPlaylistFromFiles, importAudioFilesIntoPlaylist, enrichPlaylist, downloadForOffline, removeOfflineAudio, clearDownloadedAudio, persistStorage,
  }), [ready, playlists, savedTracks, offlineMap, storageInfo, persistGranted, getCoverUrl, createPlaylist, updatePlaylist, addTracksToPlaylist, removeTrackFromPlaylist, moveTrack, renamePlaylist, setPlaylistAccent, deletePlaylistById, attachFileToTrack, createPlaylistFromFiles, importAudioFilesIntoPlaylist, enrichPlaylist, downloadForOffline, removeOfflineAudio, clearDownloadedAudio, persistStorage])

  return <LibraryCtx.Provider value={value}>{children}</LibraryCtx.Provider>
}

export function useLibrary(): LibraryCtxValue {
  const v = useContext(LibraryCtx)
  if (!v) throw new Error('useLibrary must be used within LibraryProvider')
  return v
}
