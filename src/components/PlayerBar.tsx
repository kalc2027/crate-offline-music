import { Play, Pause, SkipBack, SkipForward, Shuffle, Repeat, Repeat1, Volume2, VolumeX, ListMusic, HardDrive, Loader2, ChevronUp } from 'lucide-react'
import { usePlayer } from '../context/PlayerContext'
import { formatTime } from '../lib/utils'
import { Artwork } from './Artwork'
import type { CSSProperties } from 'react'

export function PlayerBar() {
  const {
    currentTrack, queue, isPlaying, currentTime, duration, volume, muted, shuffle, repeat, isBuffering,
    isOfflineSource, sourceKind, setSheetOpen, togglePlay, next, prev, seekTo, setVolume, toggleMute, toggleShuffle, cycleRepeat,
  } = usePlayer()

  if (!currentTrack) return null

  const pct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0
  const rangeStyle = { '--pct': `${pct}%`, '--bar-color': '#00ff66' } as CSSProperties

  return (
    <div className="fixed left-0 right-0 z-40 bg-[#111411] border-t border-[#2e3530] bottom-[calc(4rem_+_env(safe-area-inset-bottom))] md:bottom-0">
      <div className="md:hidden relative h-1 bg-[#2b312d]">
        <div className="h-full bg-[#00ff66]" style={{ width: `${pct}%` }} />
      </div>

      <div className="md:h-24 max-w-[1800px] mx-auto px-3 sm:px-5 py-2.5 md:py-0 flex items-center gap-3">
        <button type="button" onClick={() => setSheetOpen(true)} className="flex flex-1 md:flex-none md:w-1/4 items-center gap-3 min-w-0 text-left cursor-pointer rounded" aria-label="Open now playing screen">
          <Artwork track={currentTrack} className="w-12 h-12 md:w-14 md:h-14 rounded shrink-0" />
          <div className="min-w-0">
            <p className="font-semibold text-sm md:text-base truncate leading-tight">{currentTrack.title}</p>
            <p className="text-xs text-[#a4aea7] truncate mt-0.5">{currentTrack.artist}</p>
            <p className="font-mono-tech text-[10px] uppercase tracking-wider mt-0.5 flex items-center gap-1.5">
              {isBuffering ? (
                <span className="text-[#8fceee] inline-flex items-center gap-1"><Loader2 className="w-3 h-3 animate-spin" /> Loading</span>
              ) : isOfflineSource ? (
                <span className="text-[#00ff66] inline-flex items-center gap-1"><HardDrive className="w-3 h-3" /> Offline · No ads</span>
              ) : sourceKind === 'preview' ? (
                <span className="text-[#f4b970]">30s preview · online</span>
              ) : (
                <span className="text-[#8fceee]">Streaming · online</span>
              )}
            </p>
          </div>
          <ChevronUp className="w-4 h-4 text-[#7d8780] md:hidden shrink-0" />
        </button>

        <div className="hidden md:flex flex-1 flex-col items-center max-w-2xl mx-auto">
          <div className="flex items-center gap-3">
            <button type="button" onClick={toggleShuffle} aria-label={shuffle ? 'Turn shuffle off' : 'Turn shuffle on'} aria-pressed={shuffle} className={`w-11 h-11 flex items-center justify-center rounded cursor-pointer ${shuffle ? 'text-[#00ff66]' : 'text-[#9ba59e] hover:text-white'}`}>
              <Shuffle className="w-4 h-4" />
            </button>
            <button type="button" onClick={prev} aria-label="Previous track" className="w-11 h-11 flex items-center justify-center rounded text-[#e8ece9] hover:bg-[#232824] cursor-pointer">
              <SkipBack className="w-5 h-5 fill-current" />
            </button>
            <button type="button" onClick={togglePlay} aria-label={isPlaying ? 'Pause' : 'Play'} className="w-12 h-12 rounded-full bg-[#00ff66] hover:bg-[#3dff86] text-[#101512] flex items-center justify-center cursor-pointer transition-transform active:scale-95">
              {isBuffering ? <Loader2 className="w-5 h-5 animate-spin" /> : isPlaying ? <Pause className="w-5 h-5 fill-current" /> : <Play className="w-5 h-5 fill-current ml-0.5" />}
            </button>
            <button type="button" onClick={next} aria-label="Next track" className="w-11 h-11 flex items-center justify-center rounded text-[#e8ece9] hover:bg-[#232824] cursor-pointer">
              <SkipForward className="w-5 h-5 fill-current" />
            </button>
            <button type="button" onClick={cycleRepeat} aria-label={`Repeat mode: ${repeat}`} className={`w-11 h-11 flex items-center justify-center rounded cursor-pointer ${repeat !== 'off' ? 'text-[#00ff66]' : 'text-[#9ba59e] hover:text-white'}`}>
              {repeat === 'one' ? <Repeat1 className="w-4 h-4" /> : <Repeat className="w-4 h-4" />}
            </button>
          </div>
          <div className="w-full flex items-center gap-3 -mt-1">
            <span className="font-mono-tech text-[11px] text-[#a4aea7] w-10 text-right">{formatTime(currentTime)}</span>
            <input type="range" className="scrubber" min={0} max={Math.max(duration, 1)} step={0.5} value={Math.min(currentTime, Math.max(duration, 1))} onChange={e => seekTo(Number(e.target.value))} style={rangeStyle} aria-label="Seek position" />
            <span className="font-mono-tech text-[11px] text-[#a4aea7] w-10">{formatTime(duration)}</span>
          </div>
        </div>

        <div className="flex items-center gap-1 md:gap-2 md:w-1/4 md:justify-end shrink-0">
          <button type="button" onClick={prev} aria-label="Previous track" className="hidden sm:flex md:hidden w-11 h-11 items-center justify-center rounded text-[#e8ece9] cursor-pointer">
            <SkipBack className="w-5 h-5 fill-current" />
          </button>
          <button type="button" onClick={togglePlay} aria-label={isPlaying ? 'Pause' : 'Play'} className="w-12 h-12 rounded-full bg-[#00ff66] text-[#101512] flex items-center justify-center cursor-pointer md:hidden">
            {isBuffering ? <Loader2 className="w-5 h-5 animate-spin" /> : isPlaying ? <Pause className="w-5 h-5 fill-current" /> : <Play className="w-5 h-5 fill-current ml-0.5" />}
          </button>
          <button type="button" onClick={next} aria-label="Next track" className="w-12 h-12 flex items-center justify-center rounded text-[#e8ece9] hover:bg-[#232824] cursor-pointer">
            <SkipForward className="w-5 h-5 fill-current" />
          </button>

          <div className="hidden md:flex items-center gap-1 ml-2">
            <button type="button" onClick={toggleMute} aria-label={muted ? 'Unmute' : 'Mute'} className="w-10 h-10 flex items-center justify-center text-[#a4aea7] hover:text-white cursor-pointer">
              {muted || volume === 0 ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <input type="range" min={0} max={1} step={0.02} value={muted ? 0 : volume} onChange={e => setVolume(Number(e.target.value))} aria-label="Volume" className="scrubber !w-20" style={{ '--pct': `${(muted ? 0 : volume) * 100}%`, '--bar-color': '#00ff66' } as CSSProperties} />
            <button type="button" onClick={() => setSheetOpen(true)} aria-label={`Open queue (${queue.length} tracks)`} className="ml-2 h-11 px-3 flex items-center gap-2 border border-[#343b36] hover:bg-[#222824] rounded font-mono-tech text-xs cursor-pointer">
              <ListMusic className="w-4 h-4" /> {queue.length}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
