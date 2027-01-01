import { useRef, useState } from 'react'
import { Download, Disc3, FileMusic, ListPlus, Trash2, HardDriveDownload, ArrowUp, ArrowDown } from 'lucide-react'
import type { Track } from '../types/music'
import { useLibrary } from '../context/LibraryContext'
import { usePlayer } from '../context/PlayerContext'
import { useToast } from '../context/ToastContext'
import { ModalShell } from './ModalShell'
import { Artwork } from './Artwork'
import { formatBytes } from '../lib/utils'

export function TrackActionsModal({
  track,
  playlistId,
  onClose,
  onFindAudius,
}: {
  track: Track | null
  playlistId?: string
  onClose: () => void
  onFindAudius: (track: Track) => void
}) {
  const { offlineMap, downloadForOffline, attachFileToTrack, removeOfflineAudio, removeTrackFromPlaylist, moveTrack } = useLibrary()
  const { addToQueue } = usePlayer()
  const { pushToast } = useToast()
  const fileRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)

  const offline = track ? offlineMap[track.audioKey] : undefined

  const handlePreviewDownload = async () => {
    if (!track) return
    setBusy(true)
    try {
      if (track.streamUrl && !track.previewUrl) {
        await downloadForOffline(track, 'stream')
        pushToast(`Full track "${track.title}" saved offline.`, 'ok')
      } else if (track.previewUrl) {
        await downloadForOffline(track, 'preview')
        pushToast(`30-second licensed preview of "${track.title}" saved offline.`, 'ok')
      } else {
        onClose()
        onFindAudius(track)
        return
      }
      onClose()
    } catch (e) {
      pushToast(e instanceof Error ? e.message : 'Download failed', 'err')
    } finally {
      setBusy(false)
    }
  }

  return (
    <ModalShell open={!!track} onClose={onClose} title="Track options" subtitle={track ? `${track.title} — ${track.artist}` : undefined} maxWidth="max-w-lg">
      {track && (
        <div className="space-y-3">
          <div className="flex items-center gap-4 pb-3 border-b border-[#2a2f2b]">
            <Artwork track={track} className="w-16 h-16 rounded" />
            <div className="min-w-0">
              <p className="font-semibold truncate">{track.title}</p>
              <p className="text-sm text-[#a4aea7] truncate">{track.artist}</p>
              {offline && (
                <p className="font-mono-tech text-[11px] text-[#00ff66] mt-1 uppercase">
                  {offline.kind === 'preview' ? '30s preview offline' : 'Full audio offline'} · {formatBytes(offline.size)}
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={handlePreviewDownload}
            className="w-full min-h-[52px] flex items-center gap-3 px-4 py-3 bg-[#222724] hover:bg-[#2b322d] border border-[#353d37] rounded text-left cursor-pointer transition-colors disabled:opacity-50"
          >
            <Download className="w-5 h-5 text-[#00ff66] shrink-0" />
            <span className="flex-1">
              <span className="block font-semibold text-sm">
                {track.previewUrl ? (offline?.kind === 'preview' ? 'Re-download 30s offline preview' : 'Download 30s preview offline') : track.streamUrl ? 'Download full track offline' : 'Download available audio offline'}
              </span>
              <span className="block text-xs text-[#a4aea7]">Saved in this browser and plays without ads</span>
            </span>
          </button>

          <button
            type="button"
            onClick={() => { onClose(); onFindAudius(track) }}
            className="w-full min-h-[52px] flex items-center gap-3 px-4 py-3 bg-[#222724] hover:bg-[#2b322d] border border-[#353d37] rounded text-left cursor-pointer transition-colors"
          >
            <Disc3 className="w-5 h-5 text-[#8fceee] shrink-0" />
            <span className="flex-1">
              <span className="block font-semibold text-sm">Find full-length track (Audius)</span>
              <span className="block text-xs text-[#a4aea7]">Search independent artist versions & remixes to keep full-length offline</span>
            </span>
          </button>

          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="w-full min-h-[52px] flex items-center gap-3 px-4 py-3 bg-[#222724] hover:bg-[#2b322d] border border-[#353d37] rounded text-left cursor-pointer transition-colors"
          >
            <FileMusic className="w-5 h-5 text-[#f4b970] shrink-0" />
            <span className="flex-1">
              <span className="block font-semibold text-sm">Match with my audio file (MP3, FLAC, M4A…)</span>
              <span className="block text-xs text-[#a4aea7]">Use a file you own for full-length offline playback of this track</span>
            </span>
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="audio/*,.mp3,.flac,.m4a,.wav,.ogg,.aac"
            className="hidden"
            onChange={async e => {
              const f = e.target.files?.[0]
              e.target.value = ''
              if (!f) return
              try {
                await attachFileToTrack(track, f)
                pushToast(`Matched "${track.title}" with ${f.name}. Now plays full-length offline.`, 'ok')
                onClose()
              } catch {
                pushToast('Could not read that audio file.', 'err')
              }
            }}
          />

          <button
            type="button"
            onClick={() => { addToQueue(track); pushToast(`Added "${track.title}" to the end of your queue.`, 'info'); onClose() }}
            className="w-full min-h-[52px] flex items-center gap-3 px-4 py-3 bg-[#222724] hover:bg-[#2b322d] border border-[#353d37] rounded text-left cursor-pointer transition-colors"
          >
            <ListPlus className="w-5 h-5 text-[#eef3ef] shrink-0" />
            <span className="font-semibold text-sm">Add to play queue</span>
          </button>

          {playlistId && (
            <div className="grid grid-cols-3 gap-2 pt-1">
              <button type="button" onClick={() => { moveTrack(playlistId, track.id, -1); onClose() }} className="min-h-[48px] flex items-center justify-center gap-1.5 border border-[#353d37] hover:bg-[#282e2a] rounded text-xs font-semibold cursor-pointer">
                <ArrowUp className="w-4 h-4" /> Move up
              </button>
              <button type="button" onClick={() => { moveTrack(playlistId, track.id, 1); onClose() }} className="min-h-[48px] flex items-center justify-center gap-1.5 border border-[#353d37] hover:bg-[#282e2a] rounded text-xs font-semibold cursor-pointer">
                <ArrowDown className="w-4 h-4" /> Move down
              </button>
              <button
                type="button"
                onClick={async () => { await removeTrackFromPlaylist(playlistId, track.id); pushToast('Removed from playlist.', 'info'); onClose() }}
                className="min-h-[48px] flex items-center justify-center gap-1.5 border border-[#ff6138]/35 text-[#ff6138] hover:bg-[#ff6138]/10 rounded text-xs font-semibold cursor-pointer"
              >
                <Trash2 className="w-4 h-4" /> Remove
              </button>
            </div>
          )}

          {offline && (
            <button
              type="button"
              onClick={async () => { await removeOfflineAudio(track.audioKey); pushToast('Offline audio removed from this device. Track entry kept.', 'info'); onClose() }}
              className="w-full min-h-[48px] flex items-center justify-center gap-2 text-sm text-[#ff6138] hover:bg-[#ff6138]/10 rounded cursor-pointer"
            >
              <HardDriveDownload className="w-4 h-4 rotate-180" /> Remove offline audio ({formatBytes(offline.size)})
            </button>
          )}
        </div>
      )}
    </ModalShell>
  )
}
