import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import type { AudioKind, Track } from '../types/music'
import { getAudio } from '../lib/db'
import { useLibrary } from './LibraryContext'

export type RepeatMode = 'off' | 'all' | 'one'

interface PlayerCtxValue {
  currentTrack: Track | null
  queue: Track[]
  queueIndex: number
  isPlaying: boolean
  currentTime: number
  duration: number
  volume: number
  muted: boolean
  shuffle: boolean
  repeat: RepeatMode
  isBuffering: boolean
  isOfflineSource: boolean
  sourceKind: AudioKind | 'stream' | null
  playbackError: string | null
  sheetOpen: boolean
  setSheetOpen: (open: boolean) => void
  playTrack: (track: Track, contextQueue?: Track[], index?: number) => void
  playAll: (tracks: Track[], shuffleFirst?: boolean) => void
  togglePlay: () => void
  next: () => void
  prev: () => void
  seekTo: (sec: number) => void
  setVolume: (v: number) => void
  toggleMute: () => void
  toggleShuffle: () => void
  cycleRepeat: () => void
  addToQueue: (track: Track) => void
  removeFromQueue: (index: number) => void
  playQueueIndex: (index: number) => void
  getAnalyser: () => AnalyserNode | null
}

const PlayerCtx = createContext<PlayerCtxValue | null>(null)

export function PlayerProvider({ children }: { children: ReactNode }) {
  const { getCoverUrl, offlineMap } = useLibrary()
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const [currentTrack, setCurrentTrack] = useState<Track | null>(null)
  const [queue, setQueue] = useState<Track[]>([])
  const [queueIndex, setQueueIndex] = useState(0)
  const [isPlaying, setIsPlaying] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [volume, setVolumeState] = useState(0.85)
  const [muted, setMuted] = useState(false)
  const [shuffle, setShuffle] = useState(false)
  const [repeat, setRepeat] = useState<RepeatMode>('off')
  const [isBuffering, setIsBuffering] = useState(false)
  const [isOfflineSource, setIsOfflineSource] = useState(false)
  const [sourceKind, setSourceKind] = useState<AudioKind | 'stream' | null>(null)
  const [playbackError, setPlaybackError] = useState<string | null>(null)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [autoplayTick, setAutoplayTick] = useState(0)

  const queueRef = useRef(queue); queueRef.current = queue
  const queueIndexRef = useRef(queueIndex); queueIndexRef.current = queueIndex
  const shuffleRef = useRef(shuffle); shuffleRef.current = shuffle
  const repeatRef = useRef(repeat); repeatRef.current = repeat
  const currentRef = useRef(currentTrack); currentRef.current = currentTrack
  const blobUrlRef = useRef<string | null>(null)
  const loadTokenRef = useRef(0)

  const audioCtxRef = useRef<AudioContext | null>(null)
  const analyserRef = useRef<AnalyserNode | null>(null)
  const graphReadyRef = useRef(false)

  const ensureGraph = useCallback(() => {
    const a = audioRef.current
    if (!a || graphReadyRef.current) {
      if (audioCtxRef.current?.state === 'suspended') audioCtxRef.current.resume().catch(() => {})
      return
    }
    try {
      const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      if (!Ctor) return
      const ctx = new Ctor()
      const src = ctx.createMediaElementSource(a)
      const analyser = ctx.createAnalyser()
      analyser.fftSize = 128
      analyser.smoothingTimeConstant = 0.8
      src.connect(analyser)
      analyser.connect(ctx.destination)
      audioCtxRef.current = ctx
      analyserRef.current = analyser
      graphReadyRef.current = true
      ctx.resume().catch(() => {})
    } catch {
      // Visualizer is optional; audio element still plays directly.
    }
  }, [])

  const playQueueAt = useCallback((tracks: Track[], index: number) => {
    if (!tracks.length) return
    const safeIdx = Math.max(0, Math.min(tracks.length - 1, index))
    setQueue(tracks)
    setQueueIndex(safeIdx)
    setCurrentTrack(tracks[safeIdx])
    setAutoplayTick(t => t + 1)
    setPlaybackError(null)
    ensureGraph()
  }, [ensureGraph])

  const playTrack = useCallback((track: Track, contextQueue?: Track[], index?: number) => {
    // Toggle if clicking the currently playing track from same context? Keep explicit play behavior for rows:
    const ctxQ = contextQueue && contextQueue.length ? contextQueue : null
    if (ctxQ) {
      let idx = typeof index === 'number' ? index : ctxQ.findIndex(t => t.id === track.id)
      if (idx < 0) idx = ctxQ.findIndex(t => t.audioKey === track.audioKey)
      if (idx < 0) { playQueueAt([track, ...ctxQ], 0); return }
      playQueueAt(ctxQ, idx)
      return
    }
    const existingIdx = queueRef.current.findIndex(t => t.id === track.id)
    if (existingIdx >= 0) {
      playQueueAt(queueRef.current, existingIdx)
    } else {
      const nextQ = [...queueRef.current, track]
      playQueueAt(nextQ, nextQ.length - 1)
    }
  }, [playQueueAt])

  const playAll = useCallback((tracks: Track[], shuffleFirst = false) => {
    if (!tracks.length) return
    if (shuffleFirst) {
      setShuffle(true)
      const first = tracks[Math.floor(Math.random() * tracks.length)]
      playQueueAt(tracks, tracks.indexOf(first))
    } else {
      playQueueAt(tracks, 0)
    }
  }, [playQueueAt])

  const next = useCallback(() => {
    const q = queueRef.current
    if (!q.length) return
    let nextIdx: number | null = null
    if (shuffleRef.current && q.length > 1) {
      do { nextIdx = Math.floor(Math.random() * q.length) } while (nextIdx === queueIndexRef.current)
    } else if (queueIndexRef.current + 1 < q.length) {
      nextIdx = queueIndexRef.current + 1
    } else if (repeatRef.current === 'all') {
      nextIdx = 0
    }
    if (nextIdx === null) {
      audioRef.current?.pause()
      if (audioRef.current) audioRef.current.currentTime = 0
      return
    }
    setQueueIndex(nextIdx)
    setCurrentTrack(q[nextIdx])
    setAutoplayTick(t => t + 1)
    ensureGraph()
  }, [ensureGraph])

  const prev = useCallback(() => {
    const a = audioRef.current
    if (a && a.currentTime > 3) { a.currentTime = 0; return }
    const q = queueRef.current
    if (queueIndexRef.current > 0) {
      const ni = queueIndexRef.current - 1
      setQueueIndex(ni)
      setCurrentTrack(q[ni])
      setAutoplayTick(t => t + 1)
      ensureGraph()
    } else if (a) {
      a.currentTime = 0
    }
  }, [ensureGraph])

  const endedRef = useRef<() => void>(() => {})
  endedRef.current = () => {
    if (repeatRef.current === 'one') {
      const a = audioRef.current
      if (a) { a.currentTime = 0; a.play().catch(() => {}) }
      return
    }
    next()
  }

  const togglePlay = useCallback(() => {
    const a = audioRef.current
    if (!a || !currentRef.current) return
    ensureGraph()
    if (a.paused) {
      a.play().catch(() => {})
    } else {
      a.pause()
    }
  }, [ensureGraph])

  // Load and play source whenever track changes or explicit play requested
  useEffect(() => {
    const a = audioRef.current
    if (!a) return
    const token = ++loadTokenRef.current
    if (blobUrlRef.current) {
      URL.revokeObjectURL(blobUrlRef.current)
      blobUrlRef.current = null
    }
    a.pause()
    setCurrentTime(0)
    setDuration(currentTrack?.durationSec ?? 0)
    setPlaybackError(null)

    if (!currentTrack) {
      setIsPlaying(false)
      return
    }

    let active = true
    setIsBuffering(true)

    ;(async () => {
      const rec = await getAudio(currentTrack.audioKey).catch(() => undefined)
      if (!active || token !== loadTokenRef.current) return

      let src = ''
      let offline = false
      let kind: AudioKind | 'stream' = 'stream'
      if (rec) {
        src = URL.createObjectURL(rec.blob)
        blobUrlRef.current = src
        offline = true
        kind = rec.kind
        a.removeAttribute('crossorigin')
        a.crossOrigin = ''
      } else if (currentTrack.streamUrl && navigator.onLine) {
        src = currentTrack.streamUrl
        kind = 'stream'
        a.crossOrigin = 'anonymous'
      } else if (currentTrack.previewUrl && navigator.onLine) {
        src = currentTrack.previewUrl
        kind = 'preview'
        a.crossOrigin = 'anonymous'
      } else {
        setIsBuffering(false)
        setIsPlaying(false)
        setIsOfflineSource(false)
        setSourceKind(null)
        setPlaybackError(navigator.onLine
          ? 'No audio saved for this track yet. Download a preview, find a full indie version, or attach your own MP3.'
          : 'You are offline and this track is not downloaded yet.')
        return
      }

      setIsOfflineSource(offline)
      setSourceKind(kind)
      a.src = src
      a.volume = volume
      a.load()
      try {
        await a.play()
        if (token === loadTokenRef.current) setIsPlaying(true)
      } catch {
        if (token === loadTokenRef.current) setIsPlaying(false)
      }
    })()

    return () => { active = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentTrack, autoplayTick])

  // Element events once
  useEffect(() => {
    const a = audioRef.current
    if (!a) return
    const onTime = () => setCurrentTime(a.currentTime)
    const onMeta = () => {
      if (Number.isFinite(a.duration)) setDuration(a.duration)
      setIsBuffering(false)
    }
    const onPlay = () => { setIsPlaying(true); setIsBuffering(false) }
    const onPause = () => setIsPlaying(false)
    const onWait = () => setIsBuffering(true)
    const onCanPlay = () => setIsBuffering(false)
    const onEnd = () => endedRef.current()
    const onErr = () => {
      if (a.getAttribute('src')) {
        setIsBuffering(false)
        setPlaybackError('Could not load this audio. Check your connection, or download it for offline playback.')
      }
    }
    a.addEventListener('timeupdate', onTime)
    a.addEventListener('loadedmetadata', onMeta)
    a.addEventListener('play', onPlay)
    a.addEventListener('pause', onPause)
    a.addEventListener('waiting', onWait)
    a.addEventListener('canplay', onCanPlay)
    a.addEventListener('ended', onEnd)
    a.addEventListener('error', onErr)
    return () => {
      a.removeEventListener('timeupdate', onTime)
      a.removeEventListener('loadedmetadata', onMeta)
      a.removeEventListener('play', onPlay)
      a.removeEventListener('pause', onPause)
      a.removeEventListener('waiting', onWait)
      a.removeEventListener('canplay', onCanPlay)
      a.removeEventListener('ended', onEnd)
      a.removeEventListener('error', onErr)
    }
  }, [])

  // Media session lock-screen integration
  const actionsRef = useRef({ play: () => {}, pause: () => {}, next, prev, seekTo: (_: number) => {} })
  actionsRef.current = {
    play: () => { const a = audioRef.current; if (a) { ensureGraph(); a.play().catch(() => {}) } },
    pause: () => audioRef.current?.pause(),
    next,
    prev,
    seekTo: (s: number) => { if (audioRef.current) audioRef.current.currentTime = s },
  }
  useEffect(() => {
    if (!('mediaSession' in navigator) || !currentTrack) return
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: currentTrack.title,
        artist: currentTrack.artist,
        album: currentTrack.album ?? '',
        artwork: [{ src: getCoverUrl(currentTrack) }],
      })
      navigator.mediaSession.setActionHandler('play', () => actionsRef.current.play())
      navigator.mediaSession.setActionHandler('pause', () => actionsRef.current.pause())
      navigator.mediaSession.setActionHandler('previoustrack', () => actionsRef.current.prev())
      navigator.mediaSession.setActionHandler('nexttrack', () => actionsRef.current.next())
      navigator.mediaSession.setActionHandler('seekto', d => { if (d.seekTime !== undefined) actionsRef.current.seekTo(d.seekTime) })
    } catch { /* ignore unsupported artwork/action */ }
  }, [currentTrack, getCoverUrl])

  useEffect(() => {
    if ('mediaSession' in navigator) navigator.mediaSession.playbackState = isPlaying ? 'playing' : 'paused'
  }, [isPlaying])

  // Keep duration label synced with offline record durations when metadata isn't loaded
  useEffect(() => {
    if (currentTrack && offlineMap[currentTrack.audioKey]?.duration && duration === (currentTrack.durationSec ?? 0)) {
      setDuration(offlineMap[currentTrack.audioKey].duration!)
    }
  }, [currentTrack, offlineMap, duration])

  const seekTo = useCallback((sec: number) => {
    const a = audioRef.current
    if (!a || !currentRef.current) return
    const max = Number.isFinite(a.duration) && a.duration > 0 ? a.duration : duration
    a.currentTime = Math.max(0, Math.min(sec, max || sec))
    setCurrentTime(a.currentTime)
  }, [duration])

  const setVolume = useCallback((v: number) => {
    const clamped = Math.max(0, Math.min(1, v))
    setVolumeState(clamped)
    if (audioRef.current) { audioRef.current.volume = clamped; audioRef.current.muted = false }
    setMuted(false)
  }, [])

  const toggleMute = useCallback(() => {
    if (audioRef.current) audioRef.current.muted = !muted
    setMuted(!muted)
  }, [muted])

  const addToQueue = useCallback((track: Track) => {
    if (!currentRef.current) {
      playQueueAt([track], 0)
      return
    }
    setQueue(prev => [...prev, track])
  }, [playQueueAt])

  const removeFromQueue = useCallback((index: number) => {
    setQueue(prev => {
      const nextQ = prev.filter((_, i) => i !== index)
      if (!nextQ.length) return []
      return nextQ
    })
    if (index < queueIndexRef.current) {
      setQueueIndex(i => Math.max(0, i - 1))
    } else if (index === queueIndexRef.current && queueRef.current.length > 1) {
      // Removing current track from queue: jump to neighbor and keep playing new selection
      const nextIdx = Math.min(index, queueRef.current.length - 2)
      const neighbor = queueRef.current[nextIdx >= index ? nextIdx + 1 : nextIdx]
      if (neighbor) {
        const nextQ = queueRef.current.filter((_, i) => i !== index)
        setQueueIndex(Math.min(nextIdx, nextQ.length - 1))
        setCurrentTrack(neighbor)
        setAutoplayTick(t => t + 1)
      }
    }
  }, [])

  const playQueueIndex = useCallback((index: number) => {
    const q = queueRef.current
    if (index >= 0 && index < q.length) {
      setQueueIndex(index)
      setCurrentTrack(q[index])
      setAutoplayTick(t => t + 1)
      ensureGraph()
    }
  }, [ensureGraph])

  // Spacebar play/pause shortcut when not typing
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (e.target as HTMLElement)?.isContentEditable) return
      if (e.code === 'Space' && currentRef.current) {
        e.preventDefault()
        togglePlay()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [togglePlay])

  const getAnalyser = useCallback(() => analyserRef.current, [])

  const value = useMemo<PlayerCtxValue>(() => ({
    currentTrack, queue, queueIndex, isPlaying, currentTime, duration, volume, muted, shuffle, repeat,
    isBuffering, isOfflineSource, sourceKind, playbackError, sheetOpen, setSheetOpen,
    playTrack, playAll, togglePlay, next, prev, seekTo, setVolume, toggleMute, toggleShuffle: () => setShuffle(s => !s),
    cycleRepeat: () => setRepeat(r => r === 'off' ? 'all' : r === 'all' ? 'one' : 'off'),
    addToQueue, removeFromQueue, playQueueIndex, getAnalyser,
  }), [currentTrack, queue, queueIndex, isPlaying, currentTime, duration, volume, muted, shuffle, repeat, isBuffering, isOfflineSource, sourceKind, playbackError, sheetOpen, playTrack, playAll, togglePlay, next, prev, seekTo, setVolume, toggleMute, addToQueue, removeFromQueue, playQueueIndex, getAnalyser])

  return (
    <PlayerCtx.Provider value={value}>
      {children}
      <audio ref={audioRef} preload="auto" />
    </PlayerCtx.Provider>
  )
}

export function usePlayer(): PlayerCtxValue {
  const v = useContext(PlayerCtx)
  if (!v) throw new Error('usePlayer must be used within PlayerProvider')
  return v
}
