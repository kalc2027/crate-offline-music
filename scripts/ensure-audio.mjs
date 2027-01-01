import fs from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const dataDir = path.resolve(__dirname, '../src/data')
const names = ['track_neon.ts', 'track_dust.ts', 'track_current.ts', 'track_glass.ts']
const missing = names.some(n => !fs.existsSync(path.join(dataDir, n)))

if (missing) {
  const res = spawnSync(process.execPath, [path.join(__dirname, 'generate-audio.mjs')], { stdio: 'inherit' })
  if (res.status !== 0) process.exit(res.status ?? 1)
}
