import type { Playlist, SourceType, Track } from '../types/music'
import type { ParsedTrack } from '../types/music'
import { makeAudioKey, textScore, titleCaseSlug, uid } from './utils'

export function detectSource(input: string): SourceType {
  const s = input.toLowerCase()
  if (s.includes('spotify.com') || s.startsWith('spotify:')) return 'spotify'
  if (s.includes('music.apple.com') || s.includes('itunes.apple.com')) return 'apple'
  if (s.includes('youtube.com') || s.includes('youtu.be') || s.includes('music.youtube')) return 'youtube'
  if (s.includes('deezer.com')) return 'deezer'
  return 'text'
}

function looksLikeUrl(s: string): boolean {
  return /^(https?:\/\/|spotify:)/i.test(s.trim()) && !s.trim().includes('\n')
}

function nameFromUrl(url: string, source: SourceType): string {
  try {
    const clean = url.startsWith('spotify:') ? url.replace(/^spotify:playlist:/, 'spotify-playlist-') : url
    const u = new URL(clean.startsWith('http') ? clean : `https://${clean}`)
    const segs = u.pathname.split('/').filter(Boolean)
    if (source === 'apple') {
      const pIdx = segs.indexOf('playlist')
      if (pIdx >= 0 && segs[pIdx + 1]) return titleCaseSlug(decodeURIComponent(segs[pIdx + 1]))
    }
    const listParam = u.searchParams.get('list')
    if (listParam) return `YouTube Playlist ${listParam.slice(-6)}`
    const last = segs[segs.length - 1] || ''
    if (last && !/^(playlist|track|album)$/.test(last) && !/^[A-Za-z0-9]{22}$/.test(last) && !/^[A-Za-z0-9_-]{11}$/.test(last)) {
      return titleCaseSlug(decodeURIComponent(last))
    }
  } catch {
    // ignore malformed URL
  }
  const names: Record<string, string> = { spotify: 'Imported Spotify Playlist', apple: 'Imported Apple Music Playlist', youtube: 'Imported YouTube Playlist', deezer: 'Imported Deezer Playlist' }
  return names[source] || 'Imported Playlist'
}

export interface LinkMetadata {
  name: string
  coverUrl?: string
  source: SourceType
  url: string
  isTrack?: boolean
  trackTitle?: string
}

export async function fetchLinkMetadata(urlInput: string): Promise<LinkMetadata> {
  const url = urlInput.trim()
  const source = detectSource(url)
  const fallbackName = nameFromUrl(url, source)
  if (source === 'spotify') {
    try {
      const cleanUrl = url.startsWith('spotify:') ? url.replace(/^spotify:(playlist|track):/, 'https://open.spotify.com/$1/') : url
      const res = await fetch(`https://open.spotify.com/oembed?url=${encodeURIComponent(cleanUrl)}`)
      if (res.ok) {
        const data = await res.json() as { title?: string; thumbnail_url?: string }
        if (data.title) {
          const isTrack = cleanUrl.includes('/track/')
          return { name: isTrack ? `Single track · ${data.title}` : data.title, coverUrl: data.thumbnail_url, source, url, isTrack, trackTitle: isTrack ? data.title : undefined }
        }
      }
    } catch {
      // network blocked -> fallback to slug name
    }
  }
  return { name: fallbackName, source, url, isTrack: /\/track\//.test(url) }
}

function cleanCell(s: string): string {
  return s
    .replace(/^\s*\d{1,3}[.)\]:]\s+/, '')
    .replace(/^\s*[-*•]\s+/, '')
    .replace(/\s+\d{1,2}:\d{2}(?::\d{2})?\s*$/, '')
    .replace(/\s*[•·|]\s*(?:\d{1,2}:\d{2})$/, '')
    .replace(/\s*(?:\(explicit\)|\[explicit\]|\[e\])\s*$/i, '')
    .trim()
}

function splitDashLine(line: string, swap: boolean): ParsedTrack | null {
  const parts = line.split(/\s+(?:-|–|—)\s+/)
  if (parts.length < 2) return null
  const first = cleanCell(parts[0])
  const second = cleanCell(parts.slice(1).join(' - '))
  if (!first || !second) return null
  return swap ? { title: second, artist: first } : { title: first, artist: second }
}

function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let inQuotes = false
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (inQuotes) {
      if (ch === '"' && text[i + 1] === '"') {
        field += '"'
        i++
      } else if (ch === '"') {
        inQuotes = false
      } else {
        field += ch
      }
    } else if (ch === '"') {
      inQuotes = true
    } else if (ch === ',') {
      row.push(field)
      field = ''
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++
      row.push(field)
      if (row.some(c => c.trim())) rows.push(row)
      row = []
      field = ''
    } else {
      field += ch
    }
  }
  row.push(field)
  if (row.some(c => c.trim())) rows.push(row)
  return rows
}

function extractFromJson(data: unknown): ParsedTrack[] {
  const out: ParsedTrack[] = []
  const visit = (node: unknown, depth: number) => {
    if (depth > 5 || !node) return
    if (Array.isArray(node)) {
      node.forEach(n => visit(n, depth + 1))
      return
    }
    if (typeof node !== 'object') return
    const obj = node as Record<string, unknown>
    const trackObj = (obj.track && typeof obj.track === 'object' ? obj.track : obj) as Record<string, unknown>
    const name = (trackObj.title ?? trackObj.name ?? trackObj.trackName ?? obj['Track Name'] ?? obj['Track title'] ?? obj['track_name']) as string | undefined
    let artist: string | undefined
    const rawArtist = trackObj.artist ?? trackObj.artists ?? trackObj.artistName ?? obj['Artist Name(s)'] ?? obj['Artist name'] ?? obj['artist_name'] ?? trackObj.performer
    if (typeof rawArtist === 'string') artist = rawArtist
    else if (Array.isArray(rawArtist)) {
      artist = rawArtist.map(a => (typeof a === 'string' ? a : (a as Record<string, unknown>)?.name)).filter(Boolean).join(', ')
    } else if (rawArtist && typeof rawArtist === 'object') {
      const ao = rawArtist as Record<string, unknown>
      if (typeof ao.name === 'string') artist = ao.name
    }
    if (typeof name === 'string' && name.trim() && (artist || depth > 0)) {
      out.push({ title: cleanCell(name), artist: artist ? artist.trim() : 'Unknown Artist' })
    }
    for (const key of ['tracks', 'items', 'data', 'playlist', 'songs', 'tracksItems', 'results']) {
      if (Array.isArray(obj[key])) visit(obj[key], depth + 1)
    }
  }
  visit(data, 0)
  const seen = new Set<string>()
  return out.filter(t => {
    const k = `${t.title.toLowerCase()}|${t.artist.toLowerCase()}`
    if (seen.has(k)) return false
    seen.add(k)
    return true
  })
}

export function parseTrackInput(raw: string, swapOrder = false): ParsedTrack[] {
  const text = raw.trim()
  if (!text) return []

  if (text.startsWith('[') || text.startsWith('{')) {
    try {
      const jsonOut = extractFromJson(JSON.parse(text))
      if (jsonOut.length) return jsonOut
    } catch {
      // fall through to line parsing
    }
  }

  const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean)
  const commaLines = lines.filter(l => (l.match(/,/g) || []).length >= 1).length
  if (lines.length >= 2 && commaLines >= Math.min(2, Math.ceil(lines.length * 0.6))) {
    const rows = parseCsv(text)
    if (rows.length) {
      const header = rows[0].map(h => h.trim().toLowerCase())
      const titleIdx = header.findIndex(h => /^(track name|title|track|song|track title|track_name)$/.test(h))
      const artistIdx = header.findIndex(h => /^(artist|artists|artist name|artist name\(s\)|artistname|artist_name)$/.test(h) || h.startsWith('artist'))
      const hasHeader = titleIdx >= 0 || artistIdx >= 0
      const start = hasHeader ? 1 : 0
      const ti = titleIdx >= 0 ? titleIdx : swapOrder ? 1 : 0
      const ai = artistIdx >= 0 ? artistIdx : swapOrder ? 0 : 1
      const out: ParsedTrack[] = []
      for (let i = start; i < rows.length; i++) {
        const r = rows[i]
        const t = cleanCell(r[ti] ?? '')
        const a = cleanCell(r[ai] ?? '')
        if (t) out.push({ title: t, artist: a || 'Unknown Artist' })
      }
      if (out.length) return out
    }
  }

  const out: ParsedTrack[] = []
  const seen = new Set<string>()
  for (const rawLine of lines) {
    if (looksLikeUrl(rawLine)) continue
    // Tab-separated copy/paste (Spotify desktop: number \t title \t artist \t album)
    if (rawLine.includes('\t')) {
      const cols = rawLine.split('\t').map(cleanCell).filter(Boolean)
      const textCols = cols.filter(c => !/^\d+$/.test(c) && !/^\d{1,2}:\d{2}/.test(c) && !/^\d{4}-\d{2}-\d{2}/.test(c))
      if (textCols.length >= 2) {
        const first = textCols[0]
        const second = textCols[1]
        const item = swapOrder ? { title: second, artist: first } : { title: first, artist: second }
        const key = `${item.title.toLowerCase()}|${item.artist.toLowerCase()}`
        if (!seen.has(key)) { seen.add(key); out.push(item) }
        continue
      }
    }
    const byDash = splitDashLine(rawLine, swapOrder)
    if (byDash) {
      const key = `${byDash.title.toLowerCase()}|${byDash.artist.toLowerCase()}`
      if (!seen.has(key)) { seen.add(key); out.push(byDash) }
      continue
    }
    // Last-resort: treat single field as title
    const single = cleanCell(rawLine)
    if (single.length >= 2 && single.length < 140) {
      const item = { title: single, artist: 'Unknown Artist' }
      const key = item.title.toLowerCase()
      if (!seen.has(key)) { seen.add(key); out.push(item) }
    }
  }
  return out
}

export function parsedToTracks(parsed: ParsedTrack[], source: SourceType = 'text'): Track[] {
  return parsed.map(p => ({
    id: uid('t'),
    audioKey: makeAudioKey(p.title, p.artist),
    title: p.title,
    artist: p.artist,
    source,
    addedAt: Date.now(),
  }))
}

export async function enrichTracks(
  tracks: Track[],
  onProgress?: (done: number, total: number) => void,
  signal?: AbortSignal,
): Promise<Track[]> {
  const result = [...tracks]
  let done = 0
  let cursor = 0
  const total = tracks.length

  const worker = async () => {
    while (cursor < result.length) {
      if (signal?.aborted) return
      const idx = cursor++
      const t = result[idx]
      if (t.previewUrl && t.artworkUrl) {
        done++
        onProgress?.(done, total)
        continue
      }
      try {
        const q = encodeURIComponent(`${t.title} ${t.artist === 'Unknown Artist' ? '' : t.artist}`.trim())
        const res = await fetch(`https://itunes.apple.com/search?term=${q}&entity=song&limit=4&media=music`, { signal })
        if (res.ok) {
          const data = await res.json() as {
            results?: Array<{
              trackName?: string; artistName?: string; collectionName?: string
              artworkUrl100?: string; previewUrl?: string; trackTimeMillis?: number; trackViewUrl?: string
            }>
          }
          const candidates = data.results ?? []
          let best: (typeof candidates)[number] | undefined
          let bestScore = 0
          for (const c of candidates) {
            if (!c.trackName) continue
            const ts = textScore(t.title, c.trackName)
            const as = t.artist === 'Unknown Artist' ? 0.6 : textScore(t.artist, c.artistName ?? '')
            const score = ts * 0.72 + as * 0.28
            if (score > bestScore) { bestScore = score; best = c }
          }
          if (best && bestScore >= 0.45) {
            result[idx] = {
              ...t,
              title: best.trackName || t.title,
              artist: best.artistName || t.artist,
              album: best.collectionName || t.album,
              artworkUrl: best.artworkUrl100 ? best.artworkUrl100.replace('100x100bb.jpg', '600x600bb.jpg') : t.artworkUrl,
              previewUrl: best.previewUrl || t.previewUrl,
              durationSec: best.trackTimeMillis ? Math.round(best.trackTimeMillis / 1000) : t.durationSec,
              externalUrl: best.trackViewUrl || t.externalUrl,
            }
          }
        }
      } catch {
        // offline or rate limited: keep unenriched metadata
      }
      done++
      onProgress?.(done, total)
      await new Promise(r => setTimeout(r, 90))
    }
  }

  await Promise.all([worker(), worker(), worker()])
  return result
}

interface AudiusRawTrack {
  id: string
  title: string
  duration: number
  genre?: string
  permalink?: string
  artwork?: Record<string, string>
  user?: { name?: string; handle?: string }
}

export async function searchAudius(query: string, limit = 20, signal?: AbortSignal): Promise<Track[]> {
  const q = encodeURIComponent(query.trim() || 'electronic')
  const res = await fetch(`https://api.audius.co/v1/tracks/search?query=${q}&limit=${limit}&app_name=CrateOffline`, { signal })
  if (!res.ok) throw new Error(`Music search unavailable (${res.status})`)
  const data = await res.json() as { data?: AudiusRawTrack[] }
  const artworkFor = (raw?: string): string | undefined => {
    if (!raw) return undefined
    try {
      const u = new URL(raw)
      if (u.pathname.startsWith('/content/')) return `https://audius-content-9.figment.io${u.pathname}`
    } catch { /* keep original */ }
    return raw
  }
  return (data.data ?? []).map(t => ({
    id: uid('aud'),
    audioKey: `audius:${t.id}`,
    title: t.title,
    artist: t.user?.name || 'Independent artist',
    album: t.genre || 'Audius',
    artworkUrl: artworkFor(t.artwork?.['480x480'] || t.artwork?.['150x150']),
    durationSec: t.duration,
    streamUrl: `https://api.audius.co/v1/tracks/${t.id}/stream?app_name=CrateOffline`,
    source: 'audius' as const,
    externalUrl: t.permalink ? `https://audius.co${t.permalink}` : undefined,
    addedAt: Date.now(),
  }))
}

export function playlistToCsv(p: Playlist): string {
  const esc = (s: string) => `"${s.replace(/"/g, '""')}"`
  const rows = [['Track Name', 'Artist Name(s)', 'Album'], ...p.tracks.map(t => [t.title, t.artist, t.album ?? ''])]
  return rows.map(r => r.map(esc).join(',')).join('\n')
}

export function downloadTextFile(content: string, filename: string, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mime })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
