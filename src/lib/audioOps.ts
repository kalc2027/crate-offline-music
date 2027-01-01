import type { AudioKind, AudioRecord, Track } from '../types/music'
import { measureBlobDuration } from './id3'
import { putAudio } from './db'

async function fetchCoverBlob(url?: string): Promise<Blob | undefined> {
  if (!url || url.startsWith('data:') || url.startsWith('blob:')) return undefined
  try {
    const res = await fetch(url.replace('600x600bb.jpg', '300x300bb.jpg'))
    if (!res.ok) return undefined
    const blob = await res.blob()
    return blob.type.startsWith('image/') ? blob : undefined
  } catch {
    return undefined
  }
}

export async function downloadTrackToDevice(
  track: Track,
  mode: 'preview' | 'stream',
  targetAudioKey?: string,
  signal?: AbortSignal,
): Promise<AudioRecord> {
  const url = mode === 'preview' ? track.previewUrl : (track.streamUrl || track.previewUrl)
  if (!url) throw new Error('This track has no downloadable preview available.')
  if (!navigator.onLine) throw new Error('You are offline. Connect to the internet to download tracks.')

  const res = await fetch(url, { signal })
  if (!res.ok) throw new Error(`Audio download failed (${res.status})`)
  const raw = await res.blob()
  const mime = raw.type && raw.type.startsWith('audio') ? raw.type : (url.includes('.m4a') || url.includes('plus.aac') ? 'audio/mp4' : 'audio/mpeg')
  const blob = new Blob([raw], { type: mime })
  const duration = (await measureBlobDuration(blob)) ?? (mode === 'preview' ? 30 : track.durationSec)
  const coverBlob = await fetchCoverBlob(track.artworkUrl)

  const kind: AudioKind = mode === 'preview' ? 'preview' : (track.source === 'audius' ? 'indie' : 'indie')
  const record: AudioRecord = {
    audioKey: targetAudioKey ?? track.audioKey,
    blob,
    mime,
    size: blob.size,
    kind,
    duration,
    coverBlob,
    updatedAt: Date.now(),
  }
  await putAudio(record)
  return record
}
