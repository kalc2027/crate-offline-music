export function uid(prefix = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 9)}`
}

export function normalizeStr(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\((?:feat|ft|featuring|remaster|remastered|deluxe|explicit|version|edit|mix|live)[^)]*\)/gi, ' ')
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export function makeAudioKey(title: string, artist: string): string {
  const t = normalizeStr(title).replace(/\s+/g, '') || 'track'
  const a = normalizeStr(artist).replace(/\s+/g, '') || 'artist'
  return `song:${t}|${a}`.slice(0, 220)
}

export function formatTime(sec?: number): string {
  if (sec === undefined || !Number.isFinite(sec) || sec < 0) return '--:--'
  const s = Math.floor(sec)
  const m = Math.floor(s / 60)
  const r = s % 60
  return `${m}:${r.toString().padStart(2, '0')}`
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`
}

function tokens(s: string): Set<string> {
  return new Set(normalizeStr(s).split(' ').filter(w => w.length > 1 && !['the', 'and', 'feat', 'with'].includes(w)))
}

export function textScore(a: string, b: string): number {
  const ta = tokens(a)
  const tb = tokens(b)
  if (!ta.size || !tb.size) return 0
  let inter = 0
  ta.forEach(t => { if (tb.has(t)) inter++ })
  const dice = (2 * inter) / (ta.size + tb.size)
  const na = normalizeStr(a).replace(/\s/g, '')
  const nb = normalizeStr(b).replace(/\s/g, '')
  const exactBonus = na && nb && (na.includes(nb) || nb.includes(na)) ? 0.2 : 0
  return Math.min(1, dice + exactBonus)
}

export function titleCaseSlug(s: string): string {
  return s
    .replace(/\.[a-z0-9]+$/i, '')
    .replace(/[-_+]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\b\w/g, c => c.toUpperCase())
}
