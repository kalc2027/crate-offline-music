import type { Playlist } from '../types/music'
import { Artwork } from './Artwork'
import { accentHex } from '../data/accents'
import { makeCoverDataUri } from '../data/covers'

export function PlaylistCover({ playlist, className = '' }: { playlist: Playlist; className?: string }) {
  if (playlist.coverUrl) {
    return <img src={playlist.coverUrl} alt={`${playlist.name} cover`} className={`object-cover ${className}`} onError={e => { (e.currentTarget as HTMLImageElement).src = makeCoverDataUri(playlist.name, 'CRATE', accentHex(playlist.accent)) }} />
  }
  if (playlist.tracks.length >= 4) {
    return (
      <div className={`grid grid-cols-2 grid-rows-2 bg-[#1c201d] ${className}`}>
        {playlist.tracks.slice(0, 4).map((t, i) => <Artwork key={`${t.id}-${i}`} track={t} className="w-full h-full" />)}
      </div>
    )
  }
  if (playlist.tracks.length > 0) {
    return <Artwork track={playlist.tracks[0]} className={`object-cover ${className}`} accent={playlist.accent} />
  }
  return <img src={makeCoverDataUri(playlist.name, 'CRATE', accentHex(playlist.accent))} alt="" className={`object-cover ${className}`} />
}
