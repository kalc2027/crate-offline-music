import { useEffect, useState } from 'react'
import { ChevronDown, Play, Pause, SkipBack, SkipForward, Shuffle, Repeat, Repeat1, Volume2, VolumeX, HardDrive, Download, X, Disc3, Loader2 } from 'lucide-react'
import type { CSSProperties } from 'react'
import { usePlayer } from '../context/PlayerContext'
import { useLibrary } from '../context/LibraryContext'
import { useToast } from '../context/ToastContext'
import { formatTime } from '../lib/utils'
import { Artwork } from './Artwork'
import { SpectrumBars } from './SpectrumBars'
import type { Track } from '../types/music'

export function NowPlayingSheet({ onFindAudius }: { onFindAudius: (t: Track) => void }) {
  const {
    currentTrack, queue, queueIndex, isPlaying, currentTime, duration, volume, muted, shuffle, repeat,
    isBuffering, isOfflineSource, sourceKind, playbackError, sheetOpen, setSheetOpen,
    togglePlay, next, prev, seekTo, setVolume, toggleMute, toggleShuffle, cycleRepeat, removeFromQueue, playQueueIndex,
  } = usePlayer()
  const lib = useLibrary()
  const { pushToast } = useToast()
  const [tab, setTab] = useState<'player' | 'queue'>('player')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!sheetOpen) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setSheetOpen(false) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [sheetOpen, setSheetOpen])

  const pct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0
  const rangeStyle = { '--pct': `${pct}%`, '--bar-color': '#00ff66' } as CSSProperties
  const volStyle = { '--pct': `${(muted ? 0 : volume) * 100}%`, '--bar-color': '#00ff66' } as CSSProperties

  const handleSaveCurrent = async () => {
    if (!currentTrack) return
    setSaving(true)
    try {
      if (currentTrack.previewUrl) {
        await lib.downloadForOffline(currentTrack, 'preview')
        pushToast('Preview saved offline — next play will use the local file.', 'ok')
      } else if (currentTrack.streamUrl) {
        await lib.downloadForOffline(currentTrack, 'stream')
        pushToast('Full track saved offline — next play will use the local file.', 'ok')
      }
    } catch (e) {
      pushToast(e instanceof Error ? e.message : 'Download failed', 'err')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div
      inert={!sheetOpen}
      aria-hidden={!sheetOpen}
      className={`fixed inset-0 z-50 bg-[#101311] transition-transform duration-300 ease-out overflow-y-auto ${sheetOpen ? 'translate-y-0' : 'translate-y-full pointer-events-none'}`}
    >
      <div className="max-w-3xl mx-auto px-4 sm:px-6 min-h-full flex flex-col" style={{ paddingBottom: 'max(2rem, env(safe-area-inset-bottom))' }}>
        <div className="flex items-center justify-between py-3 border-b border-[#2b312d]">
          <button type="button" onClick={() => setSheetOpen(false)} className="h-11 px-3 flex items-center gap-2 text-sm font-semibold hover:bg-[#1e2420] rounded cursor-pointer">
            <ChevronDown className="w-5 h-5" /> Close
          </button>
          <div className="flex gap-1 bg-[#1b201c] p-1 rounded" role="tablist">
            <button type="button" role="tab" aria-selected={tab === 'player'} onClick={() => setTab('player')} className={`h-10 px-4 rounded font-mono-tech text-xs uppercase cursor-pointer ${tab === 'player' ? 'bg-[#00ff66] text-[#0d130f] font-bold' : 'text-[#a4aea7]'}`}>Now playing</button>
            <button type="button" role="tab" aria-selected={tab === 'queue'} onClick={() => setTab('queue')} className={`h-10 px-4 rounded font-mono-tech text-xs uppercase cursor-pointer ${tab === 'queue' ? 'bg-[#00ff66] text-[#0d130f] font-bold' : 'text-[#a4aea7]'}`}>Queue ({queue.length})</button>
          </div>
          <span className="w-16 hidden sm:block text-right font-mono-tech text-xs text-[#7e8881]">CRATE</span>
        </div>

        {tab === 'player' && currentTrack && (
          <div className="py-6 sm:py-10 flex flex-col items-center">
            <div className="w-full max-w-[330px] sm:max-w-[380px]">
              <Artwork track={currentTrack} vinyl playing={isPlaying} accent="acid" className="w-full" priority />
            </div>

            <div className="w-full text-center mt-8">
              <h2 className="font-display text-4xl sm:text-5xl uppercase leading-[1.05] tracking-wide">{currentTrack.title}</h2>
              <p className="text-lg text-[#b8c2bb] mt-2">{currentTrack.artist}</p>
              {currentTrack.album && <p className="font-mono-tech text-xs text-[#7f8982] mt-1 uppercase tracking-wider">{currentTrack.album}</p>}
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              {isOfflineSource ? (
                <span className="inline-flex items-center gap-2 px-3 py-1.5 bg-[#00ff66]/12 text-[#00ff66] border border-[#00ff66]/30 rounded font-mono-tech text-xs uppercase">
                  <HardDrive className="w-3.5 h-3.5" /> {sourceKind === 'preview' ? '30s preview offline · No ads' : 'Playing offline · No ads'}
                </span>
              ) : (
                <span className="inline-flex items-center gap-2 px-3 py-1.5 bg-[#8fceee]/10 text-[#8fceee] border border-[#8fceee]/25 rounded font-mono-tech text-xs uppercase">
                  {sourceKind === 'preview' ? '30s preview · Online' : 'Streaming online'}
                </span>
              )}
              {!isOfflineSource && (currentTrack.previewUrl || currentTrack.streamUrl) && (
                <button type="button" onClick={handleSaveCurrent} disabled={saving} className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#3b443e] hover:bg-[#222923] rounded font-mono-tech text-xs uppercase cursor-pointer">
                  {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />} Save offline
                </button>
              )}
            </div>

            {playbackError && (
              <div className="w-full mt-5 p-4 bg-[#ff6138]/10 border border-[#ff6138]/30 rounded text-sm text-[#ffc2b4] text-center">
                <p>{playbackError}</p>
                <button type="button" onClick={() => { setSheetOpen(false); onFindAudius(currentTrack) }} className="mt-3 h-11 px-4 inline-flex items-center gap-2 bg-[#00ff66] text-[#0d130f] font-bold rounded cursor-pointer">
                  <Disc3 className="w-4 h-4" /> Find full track to save offline
                </button>
              </div>
            )}

            <div className="w-full max-w-xl mt-8">
              <SpectrumBars active={sheetOpen && tab === 'player' && isPlaying} />
              <div className="flex items-center gap-3">
                <span className="font-mono-tech text-xs text-[#a4aea7] w-11 text-right">{formatTime(currentTime)}</span>
                <input type="range" className="scrubber" min={0} max={Math.max(duration, 1)} step={0.25} value={Math.min(currentTime, Math.max(duration, 1))} onChange={e => seekTo(Number(e.target.value))} style={rangeStyle} aria-label="Seek position" />
                <span className="font-mono-tech text-xs text-[#a4aea7] w-11">{formatTime(duration)}</span>
              </div>
            </div>

            <div className="flex items-center justify-center gap-4 sm:gap-8 mt-2">
              <button type="button" onClick={toggleShuffle} aria-label="Shuffle" aria-pressed={shuffle} className={`w-12 h-12 flex items-center justify-center rounded-full cursor-pointer ${shuffle ? 'text-[#00ff66] bg-[#00ff66]/10' : 'text-[#a4aea7] hover:text-white'}`}>
                <Shuffle className="w-5 h-5" />
              </button>
              <button type="button" onClick={prev} aria-label="Previous track" className="w-14 h-14 flex items-center justify-center rounded-full text-white hover:bg-[#202622] cursor-pointer">
                <SkipBack className="w-7 h-7 fill-current" />
              </button>
              <button type="button" onClick={togglePlay} aria-label={isPlaying ? 'Pause' : 'Play'} className="w-20 h-20 rounded-full bg-[#00ff66] hover:bg-[#45ff8f] text-[#0d130f] flex items-center justify-center shadow-[0_0_40px_rgba(0,255,102,0.2)] cursor-pointer transition-transform active:scale-95">
                {isBuffering ? <Loader2 className="w-8 h-8 animate-spin" /> : isPlaying ? <Pause className="w-8 h-8 fill-current" /> : <Play className="w-8 h-8 fill-current ml-1" />}
              </button>
              <button type="button" onClick={next} aria-label="Next track" className="w-14 h-14 flex items-center justify-center rounded-full text-white hover:bg-[#202622] cursor-pointer">
                <SkipForward className="w-7 h-7 fill-current" />
              </button>
              <button type="button" onClick={cycleRepeat} aria-label={`Repeat ${repeat}`} className={`w-12 h-12 flex items-center justify-center rounded-full cursor-pointer ${repeat !== 'off' ? 'text-[#00ff66] bg-[#00ff66]/10' : 'text-[#a4aea7] hover:text-white'}`}>
                {repeat === 'one' ? <Repeat1 className="w-5 h-5" /> : <Repeat className="w-5 h-5" />}
              </button>
            </div>

            <div className="w-full max-w-xs flex items-center gap-2 mt-4">
              <button type="button" onClick={toggleMute} aria-label={muted ? 'Unmute' : 'Mute'} className="w-11 h-11 flex items-center justify-center text-[#a4aea7] cursor-pointer">
                {muted || volume === 0 ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
              </button>
              <input type="range" min={0} max={1} step={0.02} value={muted ? 0 : volume} onChange={e => setVolume(Number(e.target.value))} aria-label="Volume" className="scrubber" style={volStyle} />
            </div>

            {!isOfflineSource && (
              <p className="text-xs text-[#8d9790] text-center max-w-md mt-4">
                Want this full track offline? <button type="button" onClick={() => { setSheetOpen(false); onFindAudius(currentTrack) }} className="underline text-[#00ff66] cursor-pointer">Search full indie versions</button> or use Track options to attach your own MP3.
              </p>
            )}
          </div>
        )}

        {tab === 'queue' && (
          <div className="py-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display text-2xl uppercase">Play queue</h3>
              <span className="font-mono-tech text-xs text-[#a4aea7]">{queue.length} tracks · {queue.filter(t => lib.offlineMap[t.audioKey]).length} offline-ready</span>
            </div>
            {queue.length === 0 ? (
              <p className="py-16 text-center text-[#a4aea7]">Queue is empty. Play a playlist or add tracks from their options menu.</p>
            ) : (
              <div className="border-t border-[#2a302c]">
                {queue.map((t, i) => (
                  <div key={`${t.id}-${i}`} className={`flex items-center gap-3 py-2.5 px-2 border-b border-[#242a26] ${i === queueIndex ? 'bg-[#1d241f]' : ''}`}>
                    <button type="button" onClick={() => playQueueIndex(i)} className="flex-1 flex items-center gap-3 min-w-0 text-left cursor-pointer">
                      <span className="font-mono-tech text-xs w-6 text-[#8b958e]">{i + 1}</span>
                      <Artwork track={t} className="w-11 h-11 rounded" />
                      <div className="min-w-0">
                        <p className={`font-semibold text-sm truncate ${i === queueIndex ? 'text-[#00ff66]' : ''}`}>{t.title}</p>
                        <p className="text-xs text-[#a4aea7] truncate">{t.artist}</p>
                      </div>
                    </button>
                    {lib.offlineMap[t.audioKey] && <span className="hidden sm:inline font-mono-tech text-[10px] text-[#00ff66] uppercase">Offline</span>}
                    <button type="button" onClick={() => removeFromQueue(i)} aria-label={`Remove ${t.title} from queue`} className="w-11 h-11 flex items-center justify-center text-[#a4aea7] hover:text-[#ff6138] rounded cursor-pointer">
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
