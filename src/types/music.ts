export type SourceType =
  | 'spotify'
  | 'apple'
  | 'youtube'
  | 'deezer'
  | 'audius'
  | 'local'
  | 'text'
  | 'originals'

export type AccentKey = 'acid' | 'tangerine' | 'mustard' | 'sky' | 'pink'

export type AudioKind = 'file' | 'preview' | 'indie' | 'original'

export interface Track {
  id: string
  audioKey: string
  title: string
  artist: string
  album?: string
  artworkUrl?: string
  durationSec?: number
  previewUrl?: string
  streamUrl?: string
  source?: SourceType
  externalUrl?: string
  addedAt: number
}

export interface Playlist {
  id: string
  name: string
  description?: string
  source: SourceType
  sourceUrl?: string
  accent: AccentKey
  coverUrl?: string
  createdAt: number
  updatedAt: number
  tracks: Track[]
}

export interface AudioRecord {
  audioKey: string
  blob: Blob
  mime: string
  size: number
  kind: AudioKind
  duration?: number
  coverBlob?: Blob
  updatedAt: number
}

export interface OfflineInfo {
  kind: AudioKind
  size: number
  duration?: number
  coverUrl?: string
}

export interface ParsedTrack {
  title: string
  artist: string
}

export interface RouteState {
  page: 'home' | 'import' | 'discover' | 'offline' | 'playlist'
  playlistId?: string
}
