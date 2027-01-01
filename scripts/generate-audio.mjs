/**
 * Generates the four original Crate starter tracks as base64 MP3 TypeScript modules.
 * Pure Node.js DSP synthesis (no samples, 100% original procedural music).
 * Requires `ffmpeg` with libmp3lame (preinstalled on GitHub Actions ubuntu runners).
 */
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const OUT_DIR = path.resolve(__dirname, '../src/data')
fs.mkdirSync(OUT_DIR, { recursive: true })

const SR = 22050
const TAU = Math.PI * 2

const noteFreq = m => 440 * Math.pow(2, (m - 69) / 12)

function mulberry32(seed) {
  let a = seed >>> 0
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function adsr(n, a = 0.01, d = 0.08, s = 0.7, r = 0.12) {
  const env = new Float32Array(n)
  const na = Math.max(1, Math.min(Math.floor(a * SR), n))
  const nd = Math.max(1, Math.min(Math.floor(d * SR), n))
  const nr = Math.max(1, Math.min(Math.floor(r * SR), n))
  for (let i = 0; i < n; i++) env[i] = s
  for (let i = 0; i < na; i++) env[i] = i / na
  if (na + nd < n) for (let i = 0; i < nd; i++) env[na + i] = 1 + (s - 1) * (i / nd)
  for (let i = 0; i < nr; i++) env[n - 1 - i] = env[n - 1 - i] * (i / nr)
  return env
}

function add(buf, startSec, sig, gain = 1) {
  const start = Math.floor(startSec * SR)
  if (start >= buf.length) return
  const end = Math.min(buf.length, start + sig.length)
  for (let i = start; i < end; i++) buf[i] += sig[i - start] * gain
}

function delayFx(buf, delayS, feedback, mix) {
  const out = new Float32Array(buf)
  const d = Math.floor(delayS * SR)
  for (let k = 1; k <= 4; k++) {
    const g = mix * Math.pow(feedback, k - 1)
    const off = d * k
    for (let i = off; i < buf.length; i++) out[i] += buf[i - off] * g
  }
  return out
}

function kick(dur = 0.35) {
  const n = Math.floor(dur * SR)
  const out = new Float32Array(n)
  let phase = 0
  for (let i = 0; i < n; i++) {
    const t = i / SR
    const f = 48 + 110 * Math.exp(-t * 38)
    phase += TAU * f / SR
    out[i] = Math.sin(phase) * Math.exp(-t * 11) + 0.25 * Math.sin(phase * 2) * Math.exp(-t * 28)
  }
  return out
}

function snare(dur = 0.22, seed = 1) {
  const rng = mulberry32(seed)
  const n = Math.floor(dur * SR)
  const out = new Float32Array(n)
  const env = adsr(n, 0.002, 0.03, 0.6, 0.08)
  for (let i = 0; i < n; i++) {
    const t = i / SR
    const noise = (rng() * 2 - 1) * 0.5
    out[i] = (noise * 0.55 * Math.exp(-t * 20) + Math.sin(TAU * 185 * t) * 0.45 * Math.exp(-t * 30)) * env[i] * 1.6
  }
  return out
}

function hat(dur = 0.06, seed = 2, open_ = false) {
  const rng = mulberry32(seed)
  const n = Math.floor(dur * SR)
  const out = new Float32Array(n)
  let prev = 0
  const decay = open_ ? 11 : 28
  for (let i = 0; i < n; i++) {
    const raw = rng() * 2 - 1
    const high = raw - prev
    prev = raw
    out[i] = high * Math.exp(-(i / SR) * decay) * 0.35
  }
  return out
}

function saw(f, n) {
  const out = new Float32Array(n)
  for (let k = 1; k <= 11; k++) {
    const w = TAU * k * f / SR
    for (let i = 0; i < n; i++) out[i] += Math.sin(w * i) / k
  }
  for (let i = 0; i < n; i++) out[i] *= 0.45
  return out
}

function padChord(midis, dur, detune = 1.006) {
  const n = Math.floor(dur * SR)
  const out = new Float32Array(n)
  for (const m of midis) {
    const a = saw(noteFreq(m), n)
    const b = saw(noteFreq(m) * detune, n)
    for (let i = 0; i < n; i++) out[i] += (a[i] + 0.8 * b[i]) / midis.length
  }
  return out
}

function epChord(midis, dur) {
  const n = Math.floor(dur * SR)
  const env = adsr(n, 0.012, 0.5, 0.55, 0.25)
  const out = new Float32Array(n)
  for (const m of midis) {
    const f = noteFreq(m)
    for (let i = 0; i < n; i++) {
      const t = i / SR
      out[i] += (Math.sin(TAU * f * t) + 0.25 * Math.sin(TAU * f * 2 * t) * Math.exp(-t * 4) + 0.12 * Math.sin(TAU * f * 3 * t) * Math.exp(-t * 7)) / midis.length
    }
  }
  for (let i = 0; i < n; i++) {
    const t = i / SR
    out[i] *= env[i] * (1 + 0.18 * Math.sin(TAU * 4.5 * t))
  }
  return out
}

function sineNote(f, n, decay = 0) {
  const out = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    const t = i / SR
    out[i] = Math.sin(TAU * f * t) * (decay ? Math.exp(-t * decay) : 1)
  }
  return out
}

function exportTrack(name, buf) {
  const fadeN = Math.floor(1.2 * SR)
  for (let i = 0; i < fadeN; i++) {
    if (i < buf.length) buf[i] *= i / fadeN
    const j = buf.length - 1 - i
    if (j >= 0) buf[j] *= i / fadeN
  }
  let maxAbs = 1e-6
  const pcm = Buffer.alloc(buf.length * 2)
  for (let i = 0; i < buf.length; i++) {
    buf[i] = Math.tanh(buf[i] * 1.4)
    if (Math.abs(buf[i]) > maxAbs) maxAbs = Math.abs(buf[i])
  }
  const scale = 0.88 / maxAbs
  for (let i = 0; i < buf.length; i++) pcm.writeInt16LE(Math.round(buf[i] * scale * 32767), i * 2)

  const tmpRaw = path.join(os.tmpdir(), `crate_${name}.raw`)
  const tmpMp3 = path.join(os.tmpdir(), `crate_${name}.mp3`)
  fs.writeFileSync(tmpRaw, pcm)
  const r = spawnSync('ffmpeg', ['-y', '-f', 's16le', '-ar', String(SR), '-ac', '1', '-i', tmpRaw, '-codec:a', 'libmp3lame', '-b:a', '72k', tmpMp3], { stdio: 'ignore' })
  if (r.status !== 0) throw new Error('ffmpeg failed to encode starter audio (install ffmpeg with libmp3lame).')
  const b64 = fs.readFileSync(tmpMp3).toString('base64')
  fs.writeFileSync(path.join(OUT_DIR, `track_${name}.ts`), `// Original procedurally composed track for Crate (royalty-free).\nexport const TRACK_B64 = "${b64}";\n`)
  fs.unlinkSync(tmpRaw)
  console.log(`Generated src/data/track_${name}.ts`)
}

// 1. Neon Skylines (synthwave, 108 BPM)
{
  const beat = 60 / 108, bar = beat * 4, buf = new Float32Array(Math.floor(40 * SR))
  const chords = [[57, 60, 64, 67], [53, 57, 60, 64], [48, 52, 55, 60], [55, 59, 62, 67]]
  const roots = [45, 41, 36, 43]
  for (let b = 0; b < 20; b++) {
    const t0 = b * bar, ci = b % 4
    add(buf, t0, padChord(chords[ci], bar * 1.05, 1.008), 0.24)
    for (let e = 0; e < 8; e++) {
      const nlen = Math.floor(beat * 0.46 * SR)
      const s = saw(noteFreq(roots[ci]) * (e % 2 ? 2 : 1), nlen)
      const env = adsr(nlen, 0.005, 0.05, 0.8, 0.04)
      for (let i = 0; i < nlen; i++) s[i] *= env[i]
      add(buf, t0 + e * beat / 2, s, 0.22)
    }
    for (let k = 0; k < 4; k++) add(buf, t0 + k * beat, kick(0.3), 0.65)
    add(buf, t0 + beat, snare(), 0.5); add(buf, t0 + 3 * beat, snare(0.22, b + 3), 0.5)
    for (let e = 0; e < 8; e++) add(buf, t0 + e * beat / 2, hat(0.05, b * 10 + e, e % 2 === 1), 0.18)
    const arp = [...chords[ci], ...chords[ci].map(c => c + 12)]
    for (let s = 0; s < 16; s++) {
      const m = arp[(s * 3 + ci) % arp.length] + 12
      const nlen = Math.floor(beat / 4 * 0.85 * SR)
      const sig = sineNote(noteFreq(m), nlen)
      const env = adsr(nlen, 0.004, 0.06, 0.3, 0.05)
      for (let i = 0; i < nlen; i++) sig[i] *= env[i]
      add(buf, t0 + s * beat / 4, sig, 0.11)
    }
  }
  exportTrack('neon', delayFx(buf, beat * 0.75, 0.3, 0.22))
}

// 2. Dust & Rhodes (lo-fi, 80 BPM)
{
  const beat = 60 / 80, bar = beat * 4, buf = new Float32Array(Math.floor(40 * SR))
  const rng = mulberry32(7)
  for (let i = 0; i < buf.length; i++) buf[i] = (rng() * 2 - 1) * 0.006
  const chords = [[53, 57, 60, 64], [52, 55, 59, 62], [50, 53, 57, 60], [48, 52, 55, 59]]
  const bass = [41, 40, 38, 36]
  for (let b = 0; b < 13; b++) {
    const t0 = b * bar
    if (t0 > 38) break
    add(buf, t0, epChord(chords[b % 4], bar * 0.96), 0.5)
    add(buf, t0 + beat * 2.65, epChord(chords[b % 4], beat * 0.8), 0.22)
    for (const [off, l] of [[0, 1.4], [2.5, 0.8], [3.5, 0.4]]) {
      const nlen = Math.floor(beat * l * SR)
      const sig = sineNote(noteFreq(bass[b % 4]), nlen)
      const env = adsr(nlen, 0.015, 0.2, 0.7, 0.15)
      for (let i = 0; i < nlen; i++) sig[i] *= env[i]
      add(buf, t0 + off * beat, sig, 0.42)
    }
    add(buf, t0, kick(), 0.6); add(buf, t0 + beat * 2.5, kick(0.25), 0.35)
    add(buf, t0 + beat, snare(0.2, b), 0.35); add(buf, t0 + 3 * beat, snare(0.2, b + 5), 0.4)
    for (let e = 0; e < 8; e++) add(buf, t0 + e * beat / 2 + (e % 2 ? 0.04 * beat : 0), hat(0.045, b * 20 + e), 0.22)
  }
  exportTrack('dust', delayFx(buf, beat * 0.75, 0.35, 0.2))
}

// 3. Deep Current (deep house, 122 BPM)
{
  const beat = 60 / 122, bar = beat * 4, buf = new Float32Array(Math.floor(40 * SR))
  const chords = [[50, 53, 57, 60, 64], [46, 50, 53, 57, 60], [53, 57, 60, 64], [48, 52, 55, 60]]
  const roots = [38, 34, 41, 36]
  const scale = [62, 65, 69, 72, 74, 77], seq = [0, 2, 4, 3, 5, 4, 2, 1]
  for (let b = 0; b < 20; b++) {
    const t0 = b * bar
    if (t0 > 39) break
    for (let k = 0; k < 4; k++) {
      add(buf, t0 + k * beat, kick(0.35), 0.8)
      add(buf, t0 + k * beat + beat / 2, hat(0.12, b * 10 + k, true), 0.28)
    }
    add(buf, t0 + beat, snare(0.2, b + 1), 0.28); add(buf, t0 + 3 * beat, snare(0.2, b + 9), 0.28)
    for (const off of [0.75, 1.5, 2.75, 3.5]) {
      const nlen = Math.floor(beat * 0.35 * SR)
      const sig = sineNote(noteFreq(roots[b % 4]), nlen)
      const env = adsr(nlen, 0.008, 0.06, 0.7, 0.05)
      for (let i = 0; i < nlen; i++) sig[i] *= env[i]
      add(buf, t0 + off * beat, sig, 0.45)
    }
    add(buf, t0 + beat * 0.5, epChord(chords[b % 4], beat * 0.6), 0.35)
    add(buf, t0 + beat * 2.5, epChord(chords[b % 4], beat * 0.6), 0.3)
    for (let s = 0; s < 8; s++) {
      const m = scale[(seq[(s + b) % 8] + b) % scale.length]
      const nlen = Math.floor(beat * 0.45 * SR)
      const a = sineNote(noteFreq(m), nlen, 12)
      const c = sineNote(noteFreq(m) * 2.01, nlen, 12)
      for (let i = 0; i < nlen; i++) a[i] += 0.3 * c[i]
      add(buf, t0 + s * beat / 2, a, 0.13)
    }
  }
  exportTrack('current', delayFx(buf, beat * 0.75, 0.4, 0.25))
}

// 4. Glass Horizon (ambient, 90 BPM)
{
  const beat = 60 / 90, bar = beat * 4, buf = new Float32Array(Math.floor(40 * SR))
  const chords = [[48, 55, 60, 64, 67], [45, 52, 57, 60, 64], [41, 48, 53, 57, 60], [43, 50, 55, 59, 62]]
  const bells = [72, 76, 79, 83, 84, 79]
  for (let b = 0; b < 9; b++) {
    const t0 = b * bar
    if (t0 > 39) break
    add(buf, t0, padChord(chords[b % 4], bar * 1.2, 1.004), 0.32)
    const nlen = Math.floor(bar * SR)
    const drone = sineNote(noteFreq(chords[b % 4][0] - 12), nlen)
    const env = adsr(nlen, 0.5, 0.5, 0.8, 1.0)
    for (let i = 0; i < nlen; i++) drone[i] *= env[i]
    add(buf, t0, drone, 0.2)
    for (let s = 0; s < 4; s++) {
      const f = noteFreq(bells[(b * 3 + s * 2) % bells.length])
      const blen = Math.floor(beat * 2 * SR)
      const sig = new Float32Array(blen)
      for (let i = 0; i < blen; i++) {
        const t = i / SR
        sig[i] = (Math.sin(TAU * f * t) + 0.4 * Math.sin(TAU * f * 2.76 * t) * Math.exp(-t * 5)) * Math.exp(-t * 3.5)
      }
      add(buf, t0 + s * beat, sig, 0.14)
    }
  }
  exportTrack('glass', delayFx(buf, 0.45, 0.55, 0.35))
}
