import type { AudioRecord, Playlist } from '../types/music'

const DB_NAME = 'crate-offline-music'
const DB_VERSION = 1

let dbPromise: Promise<IDBDatabase> | null = null

function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains('playlists')) db.createObjectStore('playlists', { keyPath: 'id' })
      if (!db.objectStoreNames.contains('audio')) db.createObjectStore('audio', { keyPath: 'audioKey' })
      if (!db.objectStoreNames.contains('meta')) db.createObjectStore('meta', { keyPath: 'key' })
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error ?? new Error('Could not open offline storage'))
  })
  return dbPromise
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error ?? new Error('Storage transaction failed'))
    tx.onabort = () => reject(tx.error ?? new Error('Storage transaction aborted'))
  })
}

function reqResult<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error ?? new Error('Storage request failed'))
  })
}

export async function getAllPlaylists(): Promise<Playlist[]> {
  const db = await openDb()
  const items = await reqResult(db.transaction('playlists').objectStore('playlists').getAll()) as Playlist[]
  return items.sort((a, b) => b.createdAt - a.createdAt)
}

export async function putPlaylist(p: Playlist): Promise<void> {
  const db = await openDb()
  const tx = db.transaction('playlists', 'readwrite')
  tx.objectStore('playlists').put(p)
  await txDone(tx)
}

export async function deletePlaylist(id: string): Promise<void> {
  const db = await openDb()
  const tx = db.transaction('playlists', 'readwrite')
  tx.objectStore('playlists').delete(id)
  await txDone(tx)
}

export async function getMeta<T>(key: string): Promise<T | undefined> {
  const db = await openDb()
  const row = await reqResult(db.transaction('meta').objectStore('meta').get(key)) as { key: string; value: T } | undefined
  return row?.value
}

export async function setMeta(key: string, value: unknown): Promise<void> {
  const db = await openDb()
  const tx = db.transaction('meta', 'readwrite')
  tx.objectStore('meta').put({ key, value })
  await txDone(tx)
}

export async function getAudio(audioKey: string): Promise<AudioRecord | undefined> {
  const db = await openDb()
  return reqResult(db.transaction('audio').objectStore('audio').get(audioKey)) as Promise<AudioRecord | undefined>
}

export async function getAllAudio(): Promise<AudioRecord[]> {
  const db = await openDb()
  return reqResult(db.transaction('audio').objectStore('audio').getAll()) as Promise<AudioRecord[]>
}

export async function putAudio(rec: AudioRecord): Promise<void> {
  const db = await openDb()
  const tx = db.transaction('audio', 'readwrite')
  tx.objectStore('audio').put(rec)
  await txDone(tx)
}

export async function deleteAudio(audioKey: string): Promise<void> {
  const db = await openDb()
  const tx = db.transaction('audio', 'readwrite')
  tx.objectStore('audio').delete(audioKey)
  await txDone(tx)
}

export async function clearAllAudio(): Promise<void> {
  const db = await openDb()
  const tx = db.transaction('audio', 'readwrite')
  tx.objectStore('audio').clear()
  await txDone(tx)
}
