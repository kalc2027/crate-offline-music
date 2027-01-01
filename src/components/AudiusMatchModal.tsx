import { useEffect, useState } from 'react'
import { Search, Download, Play, Pause, Check, Loader2, ExternalLink } from 'lucide-react'
import type { Track } from '../types/music'
import { searchAudius } from '../lib/parser'
import { useLibrary } from '../context/LibraryContext'
import { usePlayer } from '../context/PlayerContext'
import { useToast } from '../context/ToastContext'
import { ModalShell } from './ModalShell'
import { formatTime } from '../lib/utils'

export function AudiusMatchModal({
  open,
  initialQuery,
  targetTrack,
  onClose,
}: {
  open: boolean
  initialQuery: string
  targetTrack?: Track
  onClose: () => void
}) {
  const [query, setQuery] = useState(initialQuery)
  const [results, setResults] = useState<Track[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [savingKey, setSavingKey] = useState<string | null>(null)
  const [savedKeys, setSavedKeys] = useState<Set<string>>(new Set())
  const { downloadForOffline, offlineMap } = useLibrary()
  const { currentTrack, isPlaying, playTrack, togglePlay } = usePlayer()
  const { pushToast } = useToast()

  useEffect(() => { setQuery(initialQuery) }, [initialQuery, open])

  const runSearch = async (q: string) => {
    if (!q.trim()) return
    setLoading(true)
    setError(null)
    try {
      const r = await searchAudius(q, 16)
      setResults(r)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Search failed. Check your internet connection.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (open && initialQuery) runSearch(initialQuery)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialQuery])

  const handleSave = async (t: Track) => {
    setSavingKey(t.audioKey)
    try {
      await downloadForOffline(t, 'stream', targetTrack ? targetTrack.audioKey : undefined)
      setSavedKeys(prev => new Set(prev).add(t.audioKey))
      if (targetTrack) {
        pushToast(`Saved full audio (${formatTime(t.durationSec)}) to "${targetTrack.title}". Plays offline now!`, 'ok')
      } else {
        pushToast(`Downloaded "${t.title}" by ${t.artist} for offline playback. Find it in Offline.`, 'ok')
      }
    } catch (e) {
      pushToast(e instanceof Error ? e.message : 'Download failed', 'err')
    } finally {
      setSavingKey(null)
    }
  }

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title={targetTrack ? 'Find full track' : 'Discover full tracks'}
      subtitle="Full-length songs from independent artists on Audius — free to stream, save offline, and play without ads."
      maxWidth="max-w-3xl"
    >
      <form onSubmit={e => { e.preventDefault(); runSearch(query) }} className="flex gap-2 mb-4">
        <div className="flex-1 relative">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#a4aea7]" aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Search song, artist or genre…"
            aria-label="Search Audius tracks"
            className="w-full h-12 pl-9 pr-3 bg-[#111311] border border-[#363d38] rounded text-base text-[#eef3ef] placeholder:text-[#79837c] focus:border-[#00ff66]"
          />
        </div>
        <button type="submit" disabled={loading} className="h-12 px-5 bg-[#00ff66] text-[#101512] font-bold text-sm uppercase tracking-wide rounded cursor-pointer hover:bg-[#2bff7e] disabled:opacity-60">
          Search
        </button>
      </form>

      <p className="text-xs text-[#a4aea7] mb-4 leading-relaxed border-l-2 border-[#8fceee] pl-3">
        Results are uploads from Audius creators. For commercial hits, results are often independent covers, remixes, or re-interpretations — check the artist name before saving.
      </p>

      {loading && (
        <div className="flex items-center gap-3 py-10 justify-center text-[#a4aea7] font-mono-tech text-sm">
          <Loader2 className="w-5 h-5 animate-spin text-[#00ff66]" /> Searching independent catalog…
        </div>
      )}
      {error && !loading && (
        <div className="p-4 bg-[#ff6138]/10 border border-[#ff6138]/30 rounded text-sm text-[#ffb4a0] mb-4 flex items-center justify-between gap-3">
          <span>{error}</span>
          <button type="button" onClick={() => runSearch(query)} className="px-3 py-2 bg-[#ff6138] text-[#140d0a] font-bold rounded cursor-pointer">Retry</button>
        </div>
      )}

      {!loading && !error && (
        <div className="divide-y divide-[#2a302c] border-y border-[#2a302c]">
          {results.length === 0 && <p className="py-8 text-center text-sm text-[#a4aea7]">No tracks found. Try another artist or keyword.</p>}
          {results.map(t => {
            const isCur = currentTrack?.id === t.id
            const isSaved = savedKeys.has(t.audioKey) || (!targetTrack && !!offlineMap[t.audioKey])
            return (
              <div key={t.id} className="flex items-center gap-3 py-3">
                <button
                  type="button"
                  onClick={() => isCur ? togglePlay() : playTrack(t, results)}
                  aria-label={`Play ${t.title} by ${t.artist}`}
                  className="relative w-12 h-12 shrink-0 bg-[#242825] rounded overflow-hidden cursor-pointer group"
                >
                  {t.artworkUrl ? <img src={t.artworkUrl} alt="" loading="lazy" className="w-full h-full object-cover" onError={e => { (e.currentTarget as HTMLImageElement).style.opacity = '0.2' }} /> : null}
                  <span className="absolute inset-0 bg-black/40 flex items-center justify-center text-white">
                    {isCur && isPlaying ? <Pause className="w-5 h-5 fill-current" /> : <Play className="w-5 h-5 fill-current" />}
                  </span>
                </button>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-sm sm:text-base truncate">{t.title}</p>
                  <p className="text-xs sm:text-sm text-[#a4aea7] truncate">{t.artist} · <span className="font-mono-tech text-[11px]">{formatTime(t.durationSec)}</span>{t.album ? ` · ${t.album}` : ''}</p>
                </div>
                {t.externalUrl && (
                  <a href={t.externalUrl} target="_blank" rel="noopener noreferrer" aria-label="Open on Audius" className="hidden sm:flex w-10 h-10 items-center justify-center text-[#a4aea7] hover:text-white rounded">
                    <ExternalLink className="w-4 h-4" />
                  </a>
                )}
                <button
                  type="button"
                  disabled={savingKey === t.audioKey || isSaved}
                  onClick={() => handleSave(t)}
                  className={`h-11 px-3 sm:px-4 flex items-center gap-2 rounded font-semibold text-xs sm:text-sm shrink-0 cursor-pointer transition-colors ${isSaved ? 'bg-[#00ff66]/15 text-[#00ff66]' : 'bg-[#00ff66] text-[#0d130f] hover:bg-[#35ff83]'}`}
                >
                  {savingKey === t.audioKey ? <Loader2 className="w-4 h-4 animate-spin" /> : isSaved ? <Check className="w-4 h-4" /> : <Download className="w-4 h-4" />}
                  <span className="hidden xs:inline sm:inline">{isSaved ? 'Saved' : 'Save full'}</span>
                </button>
              </div>
            )
          })}
        </div>
      )}
    </ModalShell>
  )
}
