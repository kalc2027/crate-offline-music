import { starterCover } from './covers'
import type { Track } from '../types/music'

export function base64ToBlob(b64: string, mime = 'audio/mpeg'): Blob {
  const bin = atob(b64)
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  return new Blob([bytes], { type: mime })
}

export const STARTER_TRACK_META = [
  { title: 'Neon Skylines', artist: 'Crate Studio', album: 'Original Offline Sessions', kind: 'neon' as const, durationSec: 40 },
  { title: 'Dust & Rhodes', artist: 'Crate Studio', album: 'Original Offline Sessions', kind: 'dust' as const, durationSec: 40 },
  { title: 'Deep Current', artist: 'Crate Studio', album: 'Original Offline Sessions', kind: 'current' as const, durationSec: 40 },
  { title: 'Glass Horizon', artist: 'Crate Studio', album: 'Original Offline Sessions', kind: 'glass' as const, durationSec: 40 },
]

export const STARTER_TRACKS: Track[] = STARTER_TRACK_META.map((d, i) => ({
  id: `original-${d.kind}`,
  audioKey: `original-${d.kind}`,
  title: d.title,
  artist: d.artist,
  album: d.album,
  artworkUrl: starterCover(d.kind),
  durationSec: d.durationSec,
  source: 'originals',
  addedAt: Date.now() - i * 1000,
}))
