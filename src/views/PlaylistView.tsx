import { useMemo, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { Play, Shuffle, Download, FileMusic, Plus, Trash2, ExternalLink, Pencil, Check, Loader2, RefreshCw, ArrowLeft, FileDown, Search, Sparkles } from 'lucide-react'
import { useLibrary } from '../context/LibraryContext'
import { usePlayer } from '../context/PlayerContext'
import { useToast } from '../context/ToastContext'
import { accentHex, ACCENT_LIST } from '../data/accents'
import { formatBytes } from '../lib/utils'
import { playlistToCsv, parseTrackInput, parsedToTracks, downloadTextFile } from '../lib/parser'
import { PlaylistCover } from '../components/PlaylistCover'
import { TrackRow } from '../components/TrackRow'
import { TrackActionsModal } from '../components/TrackActionsModal'
import { ModalShell } from '../components/ModalShell'
import { go } from '../lib/router'
import type { Track } from '../types/music'

export function PlaylistView({ playlistId, onFindAudius }: { playlistId: string; onFindAudius: (t: Track) => void }) {
  const {
    playlists, offlineMap, renamePlaylist, setPlaylistAccent, deletePlaylistById,
    importAudioFilesIntoPlaylist, addTracksToPlaylist, downloadForOffline, enrichPlaylist,
  } = useLibrary()
  const { playAll } = usePlayer()
  const { pushToast } = useToast()

  const playlist = playlists.find(p => p.id === playlistId)
  const [filter, setFilter] = useState<'all' | 'offline' | 'missing'>('all')
  const [search, setSearch] = useState('')
  const [actionTrack, setActionTrack] = useState<Track | null>(null)
  const [editing, setEditing] = useState(false)
  const [nameDraft, setNameDraft] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [addOpen, setAddOpen] = useState(false)
  const [addText, setAddText] = useState('')

  const [bulkBusy, setBulkBusy] = useState(false)
  const [bulkProgress, setBulkProgress] = useState({ done: 0, total: 0 })
  const bulkAbort = useRef<AbortController | null>(null)

  const [enrichBusy, setEnrichBusy] = useState(false)
  const [enrichProgress, setEnrichProgress] = useState({ done: 0, total: 0 })

  const fileInputRef = useRef<HTMLInputElement>(null)
  const addFileRef = useRef<HTMLInputElement>(null)

  const filtered = useMemo(() => {
    if (!playlist) return []
    return playlist.tracks.filter(t => {
      if (filter === 'offline' && !offlineMap[t.audioKey]) return false
      if (filter === 'missing' && offlineMap[t.audioKey]) return false
      if (search.trim()) {
        const q = search.toLowerCase()
        if (!`${t.title} ${t.artist}`.toLowerCase().includes(q)) return false
      }
      return true
    })
  }, [playlist, filter, search, offlineMap])

  if (!playlist) {
    return (
      <div className="p-10 text-center">
        <p className="font-display text-3xl uppercase">Playlist not found</p>
        <a href="#/" className="mt-4 inline-block px-5 py-3 bg-[#00ff66] text-[#0d130f] font-bold rounded">Back to your crate</a>
      </div>
    )
  }

  const hex = accentHex(playlist.accent)
  const offlineCount = playlist.tracks.filter(t => offlineMap[t.audioKey]).length
  const offlineBytes = playlist.tracks.reduce((sum, t) => sum + (offlineMap[t.audioKey]?.size ?? 0), 0)
  const downloadableCount = playlist.tracks.filter(t => !offlineMap[t.audioKey] && (t.previewUrl || t.streamUrl)).length
  const addParsed = parseTrackInput(addText)

  const handleDownloadAll = async () => {
    const targets = playlist.tracks.filter(t => !offlineMap[t.audioKey] && (t.previewUrl || t.streamUrl))
    if (!targets.length) {
      pushToast('No new previews available to download. Use the + actions to find full indie tracks or match MP3s.', 'info')
      return
    }
    const controller = new AbortController()
    bulkAbort.current = controller
    setBulkBusy(true)
    setBulkProgress({ done: 0, total: targets.length })
    let okCount = 0
    let failCount = 0
    for (let i = 0; i < targets.length; i++) {
      if (controller.signal.aborted) break
      const t = targets[i]
      try {
        const mode = t.streamUrl && !t.previewUrl ? 'stream' : 'preview'
        await downloadForOffline(t, mode, undefined, controller.signal)
        okCount++
      } catch {
        if (controller.signal.aborted) break
        failCount++
      }
      setBulkProgress({ done: i + 1, total: targets.length })
    }
    setBulkBusy(false)
    bulkAbort.current = null
    if (controller.signal.aborted) pushToast(`Download stopped after ${okCount} tracks.`, 'info')
    else pushToast(`Saved ${okCount} tracks offline${failCount ? ` (${failCount} failed)` : ''}.`, okCount > 0 ? 'ok' : 'err')
  }

  const handleEnrich = async () => {
    setEnrichBusy(true)
    setEnrichProgress({ done: 0, total: playlist.tracks.length })
    try {
      await enrichPlaylist(playlist.id, (done, total) => setEnrichProgress({ done, total }))
      pushToast('Artwork and previews refreshed.', 'ok')
    } catch {
      pushToast('Metadata refresh could not complete. Check connection.', 'err')
    } finally {
      setEnrichBusy(false)
    }
  }

  return (
    <div style={{ '--playlist-accent': hex } as CSSProperties} className="max-w-[1400px] mx-auto pb-10">
      <div className="px-4 sm:px-8 pt-5 sm:pt-8">
        <a href="#/" className="inline-flex items-center gap-2 text-sm text-[#a4aea7] hover:text-white min-h-[44px]">
          <ArrowLeft className="w-4 h-4" /> Back to crate
        </a>

        <div className="mt-3 flex flex-col md:flex-row gap-6 lg:gap-10 items-start">
          <div className="w-44 sm:w-56 shrink-0 mx-auto md:mx-0 relative">
            <PlaylistCover playlist={playlist} className="w-full aspect-square rounded-md shadow-2xl" />
            <div className="absolute -bottom-2 left-3 px-2.5 py-1 rounded font-mono-tech text-[10px] font-bold uppercase" style={{ background: hex, color: '#111' }}>
              {playlist.source}
            </div>
          </div>

          <div className="flex-1 min-w-0 w-full">
            <p className="font-mono-tech text-xs uppercase tracking-widest text-[#a4aea7]">Playlist · {playlist.tracks.length} tracks · {offlineCount} offline{offlineBytes > 0 ? ` · ${formatBytes(offlineBytes)}` : ''}</p>

            {editing ? (
              <form onSubmit={e => { e.preventDefault(); renamePlaylist(playlist.id, nameDraft); setEditing(false) }} className="mt-2 flex items-center gap-2">
                <input type="text" value={nameDraft} onChange={e => setNameDraft(e.target.value)} aria-label="Playlist name" className="flex-1 min-w-0 bg-[#111311] border border-[#00ff66] rounded px-3 py-2 font-display text-3xl uppercase text-white" autoFocus />
                <button type="submit" aria-label="Save name" className="w-11 h-11 bg-[#00ff66] text-[#111] rounded flex items-center justify-center cursor-pointer"><Check className="w-5 h-5" /></button>
              </form>
            ) : (
              <div className="flex items-start gap-3 mt-2">
                <h1 className="font-display text-4xl sm:text-6xl uppercase leading-[0.98] break-words">{playlist.name}</h1>
                <button type="button" onClick={() => { setNameDraft(playlist.name); setEditing(true) }} aria-label="Rename playlist" className="mt-1 w-11 h-11 shrink-0 flex items-center justify-center text-[#9aa49d] hover:text-white hover:bg-[#232824] rounded cursor-pointer">
                  <Pencil className="w-4 h-4" />
                </button>
              </div>
            )}

            {playlist.description && <p className="text-sm text-[#b3beb6] mt-3 max-w-2xl">{playlist.description}</p>}

            <div className="mt-4 flex flex-wrap items-center gap-4">
              <div className="flex items-center gap-1" role="group" aria-label="Playlist accent color">
                {ACCENT_LIST.map(a => (
                  <button key={a.key} type="button" onClick={() => setPlaylistAccent(playlist.id, a.key)} aria-label={`Set accent to ${a.label}`} aria-pressed={playlist.accent === a.key} className="w-11 h-11 flex items-center justify-center rounded-full hover:bg-white/5 cursor-pointer">
                    <span className="w-5 h-5 rounded-full" style={{ background: a.hex, boxShadow: playlist.accent === a.key ? `0 0 0 2px #141615, 0 0 0 3.5px ${a.hex}` : 'none' }} />
                  </button>
                ))}
              </div>
              {playlist.sourceUrl && (
                <a href={playlist.sourceUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#8fceee] hover:underline min-h-[44px]">
                  Open original app <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-2.5">
              <button type="button" onClick={() => playAll(playlist.tracks)} disabled={!playlist.tracks.length} className="h-12 px-6 rounded-full font-bold text-sm uppercase flex items-center gap-2 text-[#111] cursor-pointer disabled:opacity-40 transition-opacity" style={{ background: hex }}>
                <Play className="w-4 h-4 fill-current" /> Play all
              </button>
              <button type="button" onClick={() => playAll(playlist.tracks, true)} disabled={!playlist.tracks.length} className="h-12 px-5 rounded-full border border-[#3c453f] hover:bg-[#222824] font-semibold text-sm flex items-center gap-2 cursor-pointer disabled:opacity-40">
                <Shuffle className="w-4 h-4" /> Shuffle
              </button>

              {bulkBusy ? (
                <button type="button" onClick={() => bulkAbort.current?.abort()} className="h-12 px-5 rounded-full bg-[#ff6138]/20 border border-[#ff6138] text-[#ff8f73] font-bold text-sm flex items-center gap-2 cursor-pointer">
                  Stop ({bulkProgress.done}/{bulkProgress.total})
                </button>
              ) : (
                <button type="button" onClick={handleDownloadAll} className="h-12 px-5 rounded-full bg-[#222924] border border-[#3b473f] hover:border-[#00ff66] text-[#eef3ef] font-semibold text-sm flex items-center gap-2 cursor-pointer" title="Download offline audio for tracks that don't have it yet">
                  <Download className="w-4 h-4 text-[#00ff66]" /> Save offline ({downloadableCount})
                </button>
              )}

              <button type="button" onClick={() => fileInputRef.current?.click()} className="h-12 px-5 rounded-full bg-[#222924] border border-[#3b473f] hover:border-[#f4b970] text-[#eef3ef] font-semibold text-sm flex items-center gap-2 cursor-pointer">
                <FileMusic className="w-4 h-4 text-[#f4b970]" /> Add / match MP3s
              </button>
              <input ref={fileInputRef} type="file" multiple accept="audio/*,.mp3,.flac,.m4a,.wav,.ogg,.aac" className="hidden" onChange={async e => {
                const fs = Array.from(e.target.files || [])
                e.target.value = ''
                if (!fs.length) return
                try {
                  const r = await importAudioFilesIntoPlaylist(playlist.id, fs)
                  pushToast(`Matched ${r.matched} tracks to your files and added ${r.added} extra tracks — ready offline!`, 'ok')
                } catch {
                  pushToast('Could not store those files. Browser storage may be full.', 'err')
                }
              }} />

              <button type="button" onClick={() => setAddOpen(true)} className="h-12 px-5 rounded-full bg-[#222924] border border-[#3b473f] hover:bg-[#2a322c] text-sm font-semibold flex items-center gap-1.5 cursor-pointer">
                <Plus className="w-4 h-4" /> Add tracks
              </button>
            </div>

            {bulkBusy && (
              <div className="mt-4 max-w-md h-1.5 bg-[#2a302c] rounded overflow-hidden">
                <div className="h-full transition-all" style={{ width: `${(bulkProgress.done / Math.max(1, bulkProgress.total)) * 100}%`, background: hex }} />
              </div>
            )}

            {/* Offline coverage */}
            <div className="mt-6 max-w-lg">
              <div className="flex items-center justify-between font-mono-tech text-[11px] text-[#9aa49d] mb-1.5">
                <span>OFFLINE COVERAGE</span>
                <span>{playlist.tracks.length ? Math.round((offlineCount / playlist.tracks.length) * 100) : 0}%</span>
              </div>
              <div className="h-1.5 bg-[#282e2a] rounded overflow-hidden">
                <div className="h-full transition-all duration-300" style={{ width: `${playlist.tracks.length ? (offlineCount / playlist.tracks.length) * 100 : 0}%`, background: hex }} />
              </div>
            </div>
          </div>
        </div>

        {/* Tracklist controls */}
        <div className="mt-10 flex flex-wrap items-center justify-between gap-3 border-b border-[#2e3430] pb-4">
          <div className="flex flex-wrap items-center gap-2">
            {(['all', 'offline', 'missing'] as const).map(f => (
              <button key={f} type="button" onClick={() => setFilter(f)} aria-pressed={filter === f} className={`h-10 px-4 rounded-full font-mono-tech text-xs uppercase cursor-pointer border ${filter === f ? 'text-[#111] font-bold' : 'border-[#353d37] text-[#b8c2bb] hover:bg-[#222824]'}`} style={filter === f ? { background: hex, borderColor: hex } : undefined}>
                {f === 'all' ? `All (${playlist.tracks.length})` : f === 'offline' ? `Offline (${offlineCount})` : `Need audio (${playlist.tracks.length - offlineCount})`}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            <div className="relative flex-1 sm:flex-none">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#7e8881]" />
              <input type="search" value={search} onChange={e => setSearch(e.target.value)} placeholder="Filter tracks…" aria-label="Filter tracks in playlist" className="w-full sm:w-56 h-11 pl-9 pr-3 bg-[#181b19] border border-[#323933] rounded text-sm placeholder:text-[#737d76]" />
            </div>
            <button type="button" onClick={handleEnrich} disabled={enrichBusy} className="h-11 px-3 rounded border border-[#323933] hover:bg-[#222824] text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50" title="Find album art and 30s previews for tracks that don't have them">
              {enrichBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5 text-[#8fceee]" />}
              {enrichBusy ? `${enrichProgress.done}/${enrichProgress.total}` : 'Match art'}
            </button>
            <button type="button" onClick={() => downloadTextFile(playlistToCsv(playlist), `${playlist.name.replace(/[^a-z0-9]+/gi, '_')}.csv`, 'text/csv;charset=utf-8')} className="h-11 px-3 rounded border border-[#323933] hover:bg-[#222824] text-xs font-semibold flex items-center gap-1.5 cursor-pointer">
              <FileDown className="w-3.5 h-3.5" /> CSV
            </button>
            <button type="button" onClick={() => setConfirmDelete(true)} aria-label="Delete playlist" className="h-11 w-11 rounded border border-[#323933] hover:border-[#ff6138] text-[#ff8f73] flex items-center justify-center cursor-pointer">
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="py-16 text-center">
            <Sparkles className="w-8 h-8 mx-auto text-[#5f6a62] mb-3" />
            <p className="font-display text-2xl uppercase text-[#cfd8d2]">
              {playlist.tracks.length === 0 ? 'This crate is empty' : 'No tracks match this filter'}
            </p>
            <p className="text-sm text-[#a4aea7] mt-2 max-w-md mx-auto">
              {playlist.tracks.length === 0 ? 'Add tracks from a pasted list, drop your MP3 files, or discover full-length indie music to fill it up.' : 'Try switching to "All" or clearing the search box.'}
            </p>
            {playlist.tracks.length === 0 && (
              <div className="mt-5 flex flex-wrap justify-center gap-3">
                <button type="button" onClick={() => setAddOpen(true)} className="h-12 px-5 rounded-full bg-[#00ff66] text-[#0d130f] font-bold text-sm cursor-pointer">Add tracks by name</button>
                <a href="#/discover" className="h-12 px-5 rounded-full border border-[#3c453f] font-semibold text-sm inline-flex items-center">Browse full tracks</a>
              </div>
            )}
          </div>
        ) : (
          <div>
            {filtered.map((t, i) => (
              <TrackRow
                key={t.id}
                track={t}
                index={i}
                queueContext={filtered}
                onOpenActions={setActionTrack}
                accentHex={hex}
              />
            ))}
          </div>
        )}
      </div>

      <TrackActionsModal track={actionTrack} playlistId={playlist.id} onClose={() => setActionTrack(null)} onFindAudius={t => onFindAudius(t)} />

      <ModalShell open={confirmDelete} onClose={() => setConfirmDelete(false)} title="Delete playlist?" maxWidth="max-w-md">
        <p className="text-sm text-[#c4cec7] leading-relaxed">This removes <strong>{playlist.name}</strong> from your crate. Offline audio already saved on this device is kept in the Offline library so you can still play it.</p>
        <div className="mt-6 flex justify-end gap-3">
          <button type="button" onClick={() => setConfirmDelete(false)} className="h-11 px-5 rounded border border-[#3b443e] font-semibold text-sm cursor-pointer">Cancel</button>
          <button type="button" onClick={async () => { await deletePlaylistById(playlist.id); setConfirmDelete(false); pushToast('Playlist deleted.', 'info'); go('#/') }} className="h-11 px-5 rounded bg-[#ff6138] text-[#140d0a] font-bold text-sm cursor-pointer">Delete playlist</button>
        </div>
      </ModalShell>

      <ModalShell open={addOpen} onClose={() => setAddOpen(false)} title="Add tracks to playlist" subtitle="Paste lines like 'Title - Artist', upload CSV/JSON, or drop MP3s to auto-match.">
        <textarea value={addText} onChange={e => setAddText(e.target.value)} rows={7} placeholder={'Midnight City - M83\nDreams Tonite - Alvvays\n…'} className="w-full p-4 bg-[#111311] border border-[#363d38] rounded font-mono-tech text-sm" />
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <button type="button" onClick={() => addFileRef.current?.click()} className="h-11 px-4 border border-[#3b443e] rounded text-xs font-semibold flex items-center gap-2 cursor-pointer">
            <Plus className="w-4 h-4" /> Load from CSV / TXT / JSON
          </button>
          <input ref={addFileRef} type="file" accept=".csv,.json,.txt" className="hidden" onChange={async e => { const f = e.target.files?.[0]; if (f) setAddText(await f.text()); e.target.value = '' }} />
          <span className="font-mono-tech text-xs text-[#00ff66]">{addParsed.length} found</span>
        </div>
        <div className="mt-6 flex flex-wrap gap-3 justify-end">
          <button type="button" onClick={() => { setAddOpen(false); fileInputRef.current?.click() }} className="h-12 px-5 rounded-full border border-[#3b443e] font-semibold text-sm cursor-pointer">Drop MP3 files instead</button>
          <button
            type="button"
            disabled={!addParsed.length}
            onClick={async () => {
              const res = await addTracksToPlaylist(playlist.id, parsedToTracks(addParsed, 'text'))
              pushToast(`Added ${res.added} tracks${res.skipped ? ` (${res.skipped} duplicates skipped)` : ''}.`, 'ok')
              setAddText('')
              setAddOpen(false)
              if (res.added > 0) handleEnrich()
            }}
            className="h-12 px-6 rounded-full bg-[#00ff66] text-[#0d130f] font-bold text-sm cursor-pointer disabled:opacity-40"
          >
            Add {addParsed.length} tracks
          </button>
        </div>
      </ModalShell>
    </div>
  )
}
