import { useState } from 'react'
import { Play, Pause, Download, MoreHorizontal, Check, Loader2 } from 'lucide-react'
import type { Track } from '../types/music'
import { useLibrary } from '../context/LibraryContext'
import { usePlayer } from '../context/PlayerContext'
import { useToast } from '../context/ToastContext'
import { formatTime } from '../lib/utils'
import { Artwork, Equalizer } from './Artwork'

export function TrackRow({
  track,
  index,
  queueContext,
  onOpenActions,
  accentHex = '#00ff66',
}: {
  track: Track
  index: number
  queueContext: Track[]
  onOpenActions: (track: Track) => void
  accentHex?: string
}) {
  const { offlineMap, downloadForOffline } = useLibrary()
  const { currentTrack, isPlaying, playTrack, togglePlay } = usePlayer()
  const { pushToast } = useToast()
  const [busy, setBusy] = useState(false)

  const offline = offlineMap[track.audioKey]
  const isCurrent = currentTrack?.id === track.id
  const activeHere = isCurrent && isPlaying

  const handleRowPlay = () => {
    if (isCurrent) togglePlay()
    else playTrack(track, queueContext, index)
  }

  const handleQuickDownload = async () => {
    if (offline) { onOpenActions(track); return }
    if (!track.previewUrl && !track.streamUrl) { onOpenActions(track); return }
    setBusy(true)
    try {
      const mode = track.streamUrl && !track.previewUrl ? 'stream' : 'preview'
      await downloadForOffline(track, mode)
      pushToast(mode === 'stream' ? `Downloaded "${track.title}" for offline playback.` : `Saved a 30-second offline preview of "${track.title}".`, 'ok')
    } catch (e) {
      pushToast(e instanceof Error ? e.message : 'Download failed', 'err')
    } finally {
      setBusy(false)
    }
  }

  const durLabel = offline?.kind === 'preview'
    ? '0:30'
    : formatTime(offline?.duration ?? track.durationSec)

  return (
    <div
      className={`group flex items-center gap-2 sm:gap-3 px-2 sm:px-3 py-2 border-b border-[#262b28] transition-colors ${isCurrent ? 'bg-[#222824]' : 'hover:bg-[#1e221f]'}`}
      style={isCurrent ? { boxShadow: `inset 3px 0 0 ${accentHex}` } : undefined}
    >
      <button
        type="button"
        onClick={handleRowPlay}
        aria-label={isCurrent && isPlaying ? `Pause ${track.title}` : `Play ${track.title}`}
        className="w-11 h-11 shrink-0 flex items-center justify-center rounded cursor-pointer hover:bg-[#2a302c] transition-colors"
        style={{ color: isCurrent ? accentHex : '#a4aea7' }}
      >
        {isCurrent ? (
          activeHere ? <Pause className="w-5 h-5 fill-current" /> : <Play className="w-5 h-5 fill-current" />
        ) : (
          <span className="font-mono-tech text-sm group-hover:hidden">{String(index + 1).padStart(2, '0')}</span>
        )}
      </button>

      <button type="button" onClick={handleRowPlay} className="flex flex-1 items-center gap-3 min-w-0 text-left cursor-pointer py-1">
        <div className="relative shrink-0 w-11 h-11 sm:w-12 sm:h-12">
          <Artwork track={track} className="w-full h-full rounded-[2px]" />
          {isCurrent && (
            <span className="absolute inset-0 bg-black/45 flex items-center justify-center" style={{ color: accentHex }}>
              <Equalizer playing={isPlaying} />
            </span>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-[15px] sm:text-base leading-snug truncate" style={isCurrent ? { color: accentHex } : undefined}>
            {track.title}
          </p>
          <p className="text-xs sm:text-sm text-[#a4aea7] truncate">
            {track.artist}{track.album ? <span className="hidden md:inline text-[#7f8982]"> · {track.album}</span> : null}
          </p>
        </div>
      </button>

      <div className="flex items-center gap-1 sm:gap-2 shrink-0">
        {offline ? (
          <span className={`hidden xs:inline-flex sm:inline-flex items-center gap-1 px-2 py-1 font-mono-tech text-[10px] uppercase tracking-wider rounded-sm ${offline.kind === 'preview' ? 'bg-[#f4b970]/15 text-[#f4b970]' : 'bg-[#00ff66]/12 text-[#00ff66]'}`}>
            {offline.kind === 'preview' ? '30s off' : 'Offline'}
          </span>
        ) : track.streamUrl ? (
          <span className="hidden lg:inline-block px-2 py-1 font-mono-tech text-[10px] uppercase tracking-wider text-[#8fceee] border border-[#8fceee]/25 rounded-sm">Full online</span>
        ) : null}
        <span className="hidden sm:inline-block font-mono-tech text-xs text-[#a4aea7] w-11 text-right">{durLabel}</span>

        <button
          type="button"
          onClick={handleQuickDownload}
          disabled={busy}
          aria-label={offline ? `Offline options for ${track.title}` : `Download ${track.title} for offline playback`}
          title={offline ? 'Saved offline — tap for options' : 'Download for offline playback'}
          className={`w-11 h-11 flex items-center justify-center rounded cursor-pointer transition-colors ${offline ? 'text-[#00ff66] hover:bg-[#242b26]' : 'text-[#c4cec7] hover:bg-[#2a302c] hover:text-white'}`}
        >
          {busy ? <Loader2 className="w-5 h-5 animate-spin" /> : offline ? <Check className="w-5 h-5" /> : <Download className="w-4 h-4" />}
        </button>
        <button
          type="button"
          onClick={() => onOpenActions(track)}
          aria-label={`More options for ${track.title}`}
          className="w-11 h-11 flex items-center justify-center rounded text-[#c4cec7] hover:bg-[#2a302c] hover:text-white cursor-pointer transition-colors"
        >
          <MoreHorizontal className="w-5 h-5" />
        </button>
      </div>
    </div>
  )
}
