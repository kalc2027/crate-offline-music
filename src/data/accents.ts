import type { AccentKey } from '../types/music'

export interface AccentSpec {
  key: AccentKey
  label: string
  hex: string
  soft: string
  fg: string
}

export const ACCENTS: Record<AccentKey, AccentSpec> = {
  acid: { key: 'acid', label: 'Acid green', hex: '#00ff66', soft: 'rgba(0,255,102,0.13)', fg: '#0d130f' },
  tangerine: { key: 'tangerine', label: 'Tangerine', hex: '#ff6138', soft: 'rgba(255,97,56,0.14)', fg: '#140d0a' },
  mustard: { key: 'mustard', label: 'Mustard', hex: '#f4b970', soft: 'rgba(244,185,112,0.15)', fg: '#171108' },
  sky: { key: 'sky', label: 'Sky blue', hex: '#8fceee', soft: 'rgba(143,206,238,0.15)', fg: '#0b1419' },
  pink: { key: 'pink', label: 'Bubble pink', hex: '#f8a5d2', soft: 'rgba(248,165,210,0.15)', fg: '#1a0d15' },
}

export const ACCENT_LIST = Object.values(ACCENTS)

export function accentHex(key?: AccentKey): string {
  return ACCENTS[key ?? 'acid'].hex
}
