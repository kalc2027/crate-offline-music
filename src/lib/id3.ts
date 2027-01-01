import { titleCaseSlug } from './utils'

export interface AudioFileMeta {
  title: string
  artist: string
  album?: string
  coverBlob?: Blob
  durationSec?: number
}

export function measureBlobDuration(blob: Blob): Promise<number | undefined> {
  return new Promise(resolve => {
    const url = URL.createObjectURL(blob)
    const audio = new Audio()
    let done = false
    const finish = (val?: number) => {
      if (done) return
      done = true
      audio.removeAttribute('src')
      URL.revokeObjectURL(url)
      resolve(val && Number.isFinite(val) && val > 0 ? val : undefined)
    }
    const timer = window.setTimeout(() => finish(undefined), 6000)
    audio.preload = 'metadata'
    audio.onloadedmetadata = () => {
      window.clearTimeout(timer)
      finish(audio.duration)
    }
    audio.onerror = () => {
      window.clearTimeout(timer)
      finish(undefined)
    }
    audio.src = url
  })
}

function decodeText(bytes: Uint8Array, encoding: number): string {
  try {
    if (encoding === 1) return new TextDecoder('utf-16').decode(bytes).replace(/\0/g, '').trim()
    if (encoding === 2) return new TextDecoder('utf-16be').decode(bytes).replace(/\0/g, '').trim()
    if (encoding === 0) return new TextDecoder('iso-8859-1').decode(bytes).replace(/\0/g, '').trim()
    return new TextDecoder('utf-8').decode(bytes).replace(/\0/g, '').trim()
  } catch {
    return new TextDecoder().decode(bytes).replace(/\0/g, '').trim()
  }
}

function syncsafe(b0: number, b1: number, b2: number, b3: number): number {
  return ((b0 & 0x7f) << 21) | ((b1 & 0x7f) << 14) | ((b2 & 0x7f) << 7) | (b3 & 0x7f)
}

async function readId3(file: File): Promise<Partial<AudioFileMeta>> {
  try {
    const head = new Uint8Array(await file.slice(0, 10).arrayBuffer())
    if (head[0] !== 0x49 || head[1] !== 0x44 || head[2] !== 0x33) return {}
    const ver = head[3]
    const tagSize = syncsafe(head[6], head[7], head[8], head[9])
    const buf = new Uint8Array(await file.slice(10, 10 + Math.min(tagSize, 4 * 1024 * 1024)).arrayBuffer())
    const out: Partial<AudioFileMeta> = {}
    let pos = 0
    const isV22 = ver === 2
    const headerLen = isV22 ? 6 : 10

    while (pos + headerLen < buf.length) {
      const idLen = isV22 ? 3 : 4
      const id = String.fromCharCode(...buf.slice(pos, pos + idLen))
      if (!/^[A-Z0-9]+$/.test(id)) break
      const size = isV22
        ? (buf[pos + 3] << 16) | (buf[pos + 4] << 8) | buf[pos + 5]
        : ver === 4
          ? syncsafe(buf[pos + 4], buf[pos + 5], buf[pos + 6], buf[pos + 7])
          : ((buf[pos + 4] << 24) | (buf[pos + 5] << 16) | (buf[pos + 6] << 8) | buf[pos + 7]) >>> 0
      if (size <= 0 || pos + headerLen + size > buf.length) break
      const body = buf.slice(pos + headerLen, pos + headerLen + size)

      if (id === 'TIT2' || id === 'TT2') out.title = decodeText(body.slice(1), body[0])
      else if (id === 'TPE1' || id === 'TP1') out.artist = decodeText(body.slice(1), body[0]).split(/\s*\/\s*/)[0]
      else if (id === 'TALB' || id === 'TAL') out.album = decodeText(body.slice(1), body[0])
      else if ((id === 'APIC' || id === 'PIC') && !out.coverBlob) {
        const enc = body[0]
        let p = 1
        if (id === 'PIC') {
          p += 3
        } else {
          while (p < body.length && body[p] !== 0) p++
          p++
        }
        p++ // picture type
        // description terminator
        if (enc === 1 || enc === 2) {
          while (p + 1 < body.length && !(body[p] === 0 && body[p + 1] === 0)) p += 2
          p += 2
        } else {
          while (p < body.length && body[p] !== 0) p++
          p++
        }
        if (p < body.length) {
          const imgBytes = body.slice(p)
          const mime = imgBytes[0] === 0x89 && imgBytes[1] === 0x50 ? 'image/png' : 'image/jpeg'
          out.coverBlob = new Blob([imgBytes], { type: mime })
        }
      }
      pos += headerLen + size
    }
    return out
  } catch {
    return {}
  }
}

export async function readAudioFileMeta(file: File): Promise<AudioFileMeta> {
  const clean = file.name.replace(/\.[a-z0-9]{2,5}$/i, '')
  let title = titleCaseSlug(clean)
  let artist = 'Your music'
  const parts = clean.split(/\s+-\s+/)
  if (parts.length >= 2) {
    artist = parts[0].trim()
    title = parts.slice(1).join(' - ').trim()
  }
  const tag = await readId3(file)
  const durationSec = await measureBlobDuration(file)
  return {
    title: tag.title || title,
    artist: tag.artist || artist,
    album: tag.album,
    coverBlob: tag.coverBlob,
    durationSec,
  }
}
