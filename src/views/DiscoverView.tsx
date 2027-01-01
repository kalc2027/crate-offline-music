import { useEffect, useState } from 'react'
import { Search, Play, Pause, Download, Check, Loader2, Disc3, Plus } from 'lucide-react'
import type { Track } from '../types/music'
import { searchAudius } from '../lib/parser'
import { useLibrary } from '../context/LibraryContext'
import { usePlayer } from '../context/PlayerContext'
import { useToast } from '../context/ToastContext'
import { formatTime } from '../lib/utils'
import { makeCoverDataUri } from '../data/covers'

const GENRES = [
  { label: 'Lo-fi', q: 'lofi chill' },
  { label: 'House', q: 'deep house' },
  { label: 'Electronic', q: 'melodic electronic' },
  { label: 'Hip-hop', q: 'boom bap hip hop' },
  { label: 'Synthwave', q: 'synthwave retro' },
  { label: 'Ambient', q: 'ambient chill' },
  { label: 'Techno', q: 'melodic techno' },
  { label: 'Indie', q: 'indie pop' },
]

export function DiscoverView() {
  const { offlineMap, downloadForOffline, playlists, addTracksToPlaylist } = useLibrary()
  const { currentTrack, isPlaying, playTrack, togglePlay } = usePlayer()
  const { pushToast } = useToast()

  const [query, setQuery] = useState('lofi chill')
  const [results, setResults] = useState<Track[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [savingKey, setSavingKey] = useState<string | null>(null)
  const [justSaved, setJustSaved] = useState<Set<string>>(new Set())

  const runSearch = async (q: string) => {
    setLoading(true)
    setError(null)
    try {
      const r = await searchAudius(q, 24)
      setResults(r)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not reach the catalog')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    runSearch('lofi chill')
  }, [])

  const handleSave = async (t: Track) => {
    setSavingKey(t.audioKey)
    try {
      await downloadForOffline(t, 'stream')
      setJustSaved(prev => new Set(prev).add(t.audioKey))
      pushToast(`Full track "${t.title}" saved offline — no ads, plays anytime.`, 'ok')
    } catch (e) {
      pushToast(e instanceof Error ? e.message : 'Download failed', 'err')
    } finally {
      setSavingKey(null)
    }
  }

  return (
    <div className="px-4 sm:px-8 py-6 sm:py-10 max-w-[1400px] mx-auto">
      <div className="border-b border-[#2e3430] pb-8">
        <p className="font-mono-tech text-xs uppercase tracking-widest text-[#8fceee] mb-2">Full-length · Free to save offline · Ad-free</p>
        <h1 className="font-display text-5xl sm:text-7xl uppercase leading-[0.95]">Full track vault</h1>
        <p className="text-base text-[#b3beb6] max-w-2xl mt-4">
          Real full-length MP3s from independent artists on Audius. Tap download to store the complete audio file inside your browser — then play it offline anywhere with zero ads.
        </p>

        <form onSubmit={e => { e.preventDefault(); runSearch(query) }} className="mt-6 flex flex-col sm:flex-row gap-3 max-w-2xl">
          <div className="flex-1 relative">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#8f9992]" />
            <input type="search" value={query} onChange={e => setQuery(e.target.value)} aria-label="Search full offline tracks" placeholder="Search moods, genres, artists…" className="w-full h-13 pl-10 pr-4 py-3 bg-[#181b19] border border-[#363d38] rounded-full text-base placeholder:text-[#737d76] focus:border-[#00ff66]" />
          </div>
          <button type="submit" disabled={loading} className="h-13 px-7 py-3 rounded-full bg-[#00ff66] text-[#0d130f] font-bold text-sm uppercase tracking-wider cursor-pointer hover:bg-[#3dff86] disabled:opacity-60">
            Search
          </button>
        </form>

        <div className="mt-4 flex flex-wrap gap-2">
          {GENRES.map(g => (
            <button key={g.q} type="button" onClick={() => { setQuery(g.q); runSearch(g.q) }} className={`h-10 px-4 rounded-full text-xs font-semibold border cursor-pointer transition-colors ${query === g.q ? 'bg-[#eef3ef] text-[#141615] border-[#eef3ef]' : 'border-[#363d38] text-[#b8c2bb] hover:bg-[#222824]'}`}>
              {g.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="py-20 flex items-center justify-center gap-3 font-mono-tech text-sm text-[#a4aea7]">
          <Loader2 className="w-5 h-5 animate-spin text-[#00ff66]" /> Digging through the crates…
        </div>
      ) : error ? (
        <div className="my-8 p-6 border border-[#ff6138]/40 bg-[#ff6138]/10 rounded text-center">
          <p className="text-[#ffc2b4]">{error}</p>
          <button type="button" onClick={() => runSearch(query)} className="mt-4 h-11 px-6 bg-[#00ff66] text-[#0d130f] font-bold rounded cursor-pointer">Try again</button>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 lg:grid-cols-2 gap-4">
          {results.map(t => {
            const isCur = currentTrack?.id === t.id
            const isOffline = !!offlineMap[t.audioKey] || justSaved.has(t.audioKey)
            const isSaving = savingKey === t.audioKey
            return (
              <div key={t.id} className={`flex items-center gap-3 sm:gap-4 p-3.5 rounded-md border transition-colors ${isCur ? 'bg-[#1d251f] border-[#00ff66]/40' : 'bg-[#1a1d1b] border-[#2c322e] hover:border-[#3e4841]'}`}>
                <button type="button" onClick={() => isCur ? togglePlay() : playTrack(t, results)} aria-label={`${isCur && isPlaying ? 'Pause' : 'Play'} ${t.title}`} className="relative w-16 h-16 sm:w-20 sm:h-20 rounded overflow-hidden shrink-0 cursor-pointer group bg-[#222824]">
                  <img src={t.artworkUrl || makeCoverDataUri(t.title, t.artist)} alt="" loading="lazy" className="w-full h-full object-cover" onError={e => { (e.currentTarget as HTMLImageElement).src = makeCoverDataUri(t.title, t.artist) }} />
                  <span className="absolute inset-0 bg-black/45 flex items-center justify-center text-white">
                    {isCur && isPlaying ? <Pause className="w-6 h-6 fill-current" /> : <Play className="w-6 h-6 fill-current" />}
                  </span>
                </button>

                <div className="flex-1 min-w-0">
                  <p className={`font-bold text-sm sm:text-base leading-snug line-clamp-2 ${isCur ? 'text-[#00ff66]' : ''}`}>{t.title}</p>
                  <p className="text-xs sm:text-sm text-[#a4aea7] truncate mt-0.5">{t.artist}</p>
                  <p className="font-mono-tech text-[11px] text-[#7f8982] mt-1 flex items-center gap-2 flex-wrap">
                    <span>{formatTime(t.durationSec)}</span>
                    {t.album && <span className="px-1.5 py-0.5 bg-[#262b28] rounded text-[#b8c2bb]">{t.album}</span>}
                    {isOffline && <span className="text-[#00ff66] font-bold">SAVED OFFLINE</span>}
                  </p>

                  <div className="mt-2.5 flex flex-wrap items-center gap-2">
                    <button type="button" onClick={() => handleSave(t)} disabled={isSaving || isOffline} className={`h-10 px-3.5 rounded-full font-bold text-xs uppercase tracking-wide flex items-center gap-1.5 cursor-pointer ${isOffline ? 'bg-[#00ff66]/15 text-[#00ff66] cursor-default' : 'bg-[#00ff66] text-[#0d130f] hover:bg-[#3dff86] disabled:opacity-60'}`}>
                      {isSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : isOffline ? <Check className="w-3.5 h-3.5" /> : <Download className="w-3.5 h-3.5" />}
                      {isOffline ? 'Saved' : 'Save offline'}
                    </button>

                    <div className="relative flex items-center">
                      <Plus className="w-3.5 h-3.5 text-[#8fceee] absolute left-2.5 pointer-events-none" />
                      <select
                        aria-label={`Add ${t.title} to a playlist`}
                        defaultValue=""
                        onChange={async e => {
                          const pid = e.target.value
                          e.target.value = ''
                          if (!pid) return
                          const pl = playlists.find(p => p.id === pid)
                          const res = await addTracksToPlaylist(pid, [t])
                          if (pl) pushToast(res.added ? `Added "${t.title}" to ${pl.name}` : `Already in ${pl.name}`, res.added ? 'ok' : 'info')
                        }}
                        className="h-10 pl-7 pr-2 bg-[#222824] border border-[#353d37] rounded-full text-xs text-[#d8e2dc] cursor-pointer"
                      >
                        <option value="">Add to…</option>
                        {playlists.filter(p => p.source !== 'originals').map(p => <option key={p.id} value={p.id}>{p.name.slice(0, 32)}</option>)}
                      </select>
                    </div>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}

      <div className="mt-10 p-4 border border-[#2e3430] bg-[#171a18] rounded flex items-start gap-3 text-xs text-[#9aa49d] leading-relaxed">
        <Disc3 className="w-5 h-5 text-[#8fceee] shrink-0 mt-0.5" />
        <p>Music here is served openly by independent creators via Audius. Once downloaded into Crate, audio files are stored in your browser's IndexedDB and played locally — no streaming ads, no buffering, works with Wi-Fi and mobile data turned off.</p>
      </div>
    </div>
  )
}
