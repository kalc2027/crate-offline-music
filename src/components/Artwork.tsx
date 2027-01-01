import { useState } from 'react'
import type { Track } from '../types/music'
import { useLibrary } from '../context/LibraryContext'
import { makeCoverDataUri } from '../data/covers'
import { accentHex } from '../data/accents'
import type { AccentKey } from '../types/music'

export function Equalizer({ playing, className = '' }: { playing: boolean; className?: string }) {
  return (
    <span className={`inline-flex items-end gap-[2px] h-4 w-4 ${playing ? '' : 'eq-paused'} ${className}`} aria-hidden="true">
      <span className="eq-bar w-[3px] h-4 bg-current rounded-none" style={{ animationDelay: '-0.3s' }} />
      <span className="eq-bar w-[3px] h-4 bg-current rounded-none" style={{ animationDelay: '-0.7s' }} />
      <span className="eq-bar w-[3px] h-4 bg-current rounded-none" style={{ animationDelay: '-0.1s' }} />
      <span className="eq-bar w-[3px] h-4 bg-current rounded-none" style={{ animationDelay: '-0.55s' }} />
    </span>
  )
}

export function Artwork({
  track,
  className = '',
  accent,
  vinyl = false,
  playing = false,
  priority = false,
}: {
  track: Pick<Track, 'title' | 'artist' | 'artworkUrl' | 'audioKey'>
  className?: string
  accent?: AccentKey
  vinyl?: boolean
  playing?: boolean
  priority?: boolean
}) {
  const { getCoverUrl } = useLibrary()
  const [failedSrc, setFailedSrc] = useState<string | null>(null)
  const src = getCoverUrl(track)
  const shown = failedSrc === src ? makeCoverDataUri(track.title, track.artist, accent ? accentHex(accent) : undefined) : src
  const discColor = accent ? accentHex(accent) : '#00ff66'

  if (vinyl) {
    return (
      <div className={`relative aspect-square ${className}`}>
        <div className={`absolute top-[12%] left-0 w-[76%] h-[76%] transition-transform duration-500 ease-out ${playing ? 'translate-x-[34%] rotate-6' : 'translate-x-[20%]'}`} aria-hidden="true">
          <div className={`w-full h-full rounded-full bg-[#0b0d0c] border border-[#343c37] shadow-2xl flex items-center justify-center vinyl-spin ${playing ? '' : 'vinyl-paused'}`}>
            <svg viewBox="0 0 200 200" className="w-full h-full">
              <circle cx="100" cy="100" r="95" fill="none" stroke="#343b36" strokeWidth="1.5" />
              <circle cx="100" cy="100" r="86" fill="none" stroke="#2b312d" strokeWidth="1" />
              <circle cx="100" cy="100" r="77" fill="none" stroke="#343b36" strokeWidth="1.5" />
              <circle cx="100" cy="100" r="66" fill="none" stroke="#2b312d" strokeWidth="1" />
              <circle cx="100" cy="100" r="58" fill="none" stroke="#343b36" strokeWidth="1.5" />
              <circle cx="100" cy="100" r="35" fill={discColor} />
              <circle cx="100" cy="100" r="5" fill="#0b0d0c" />
              <path d="M78 83 A30 30 0 0 1 122 83" fill="none" stroke="#141615" strokeWidth="4" />
            </svg>
          </div>
        </div>
        <img
          src={shown}
          alt={`${track.title} cover art`}
          loading={priority ? 'eager' : 'lazy'}
          onError={() => setFailedSrc(src)}
          className="absolute left-0 top-[12%] z-10 w-[76%] h-[76%] object-cover bg-[#222623] shadow-xl rounded-[2px]"
        />
      </div>
    )
  }

  return (
    <img
      src={shown}
      alt={`${track.title} cover art`}
      loading={priority ? 'eager' : 'lazy'}
      onError={() => setFailedSrc(src)}
      className={`object-cover bg-[#222623] ${className}`}
    />
  )
}
