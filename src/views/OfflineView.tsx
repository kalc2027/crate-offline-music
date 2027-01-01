import { useMemo, useState } from 'react'
import { HardDrive, Play, Trash2, ShieldCheck, Eraser, Search } from 'lucide-react'
import { useLibrary } from '../context/LibraryContext'
import { usePlayer } from '../context/PlayerContext'
import { useToast } from '../context/ToastContext'
import { formatBytes, formatTime } from '../lib/utils'
import { Artwork } from '../components/Artwork'
import { ModalShell } from '../components/ModalShell'

type KindFilter = 'all' | 'full' | 'file' | 'preview'

export function OfflineView() {
  const { playlists, savedTracks, offlineMap, removeOfflineAudio, clearDownloadedAudio, storageInfo, persistStorage, persistGranted } = useLibrary()
  const { playTrack, currentTrack } = usePlayer()
  const { pushToast } = useToast()
  const [kindFilter, setKindFilter] = useState<KindFilter>('all')
  const [query, setQuery] = useState('')
  const [confirmClear, setConfirmClear] = useState(false)

  const offlineTracks = useMemo(() => {
    const map = new Map<string, (typeof playlists)[number]['tracks'][number]>()
    for (const t of savedTracks) if (offlineMap[t.audioKey]) map.set(t.audioKey, t)
    for (const p of playlists) for (const t of p.tracks) if (offlineMap[t.audioKey]) map.set(t.audioKey, t)
    return Array.from(map.values()).sort((a, b) => {
      const oa = offlineMap[a.audioKey]?.kind
      const ob = offlineMap[b.audioKey]?.kind
      if (oa === 'preview' && ob !== 'preview') return 1
      if (oa !== 'preview' && ob === 'preview') return -1
      return a.title.localeCompare(b.title)
    })
  }, [playlists, savedTracks, offlineMap])

  const visible = useMemo(() => offlineTracks.filter(t => {
    const kind = offlineMap[t.audioKey]?.kind
    if (kindFilter === 'file' && kind !== 'file') return false
    if (kindFilter === 'preview' && kind !== 'preview') return false
    if (kindFilter === 'full' && kind === 'preview') return false
    if (query.trim() && !`${t.title} ${t.artist}`.toLowerCase().includes(query.toLowerCase())) return false
    return true
  }), [offlineTracks, offlineMap, kindFilter, query])

  const totalBytes = visible.reduce((s, t) => s + (offlineMap[t.audioKey]?.size ?? 0), 0)
  const fullCount = offlineTracks.filter(t => offlineMap[t.audioKey]?.kind !== 'preview').length
  const previewCount = offlineTracks.length - fullCount
  const quotaPct = storageInfo.quota > 0 ? Math.min(100, (storageInfo.usage / storageInfo.quota) * 100) : 0

  return (
    <div className="px-4 sm:px-8 py-6 sm:py-10 max-w-[1400px] mx-auto">
      <div className="mb-8">
        <p className="font-mono-tech text-xs uppercase tracking-widest text-[#00ff66] mb-2">Stored inside this device</p>
        <h1 className="font-display text-5xl sm:text-7xl uppercase leading-[0.95]">Offline vault</h1>
        <p className="text-base text-[#b3beb6] max-w-2xl mt-4">Every track below has its audio stored locally in your browser. Turn on airplane mode — these keep playing without ads.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-8">
        <div className="lg:col-span-2 bg-[#1a1d1b] border border-[#2e3530] rounded-md p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <span className="font-mono-tech text-xs uppercase tracking-wider text-[#a4aea7] flex items-center gap-2"><HardDrive className="w-4 h-4 text-[#00ff66]" /> Browser storage</span>
            <span className="font-mono-tech text-xs text-[#eef3ef]">{formatBytes(storageInfo.usage)} {storageInfo.quota ? `of ${formatBytes(storageInfo.quota)} available` : ''}</span>
          </div>
          <div className="h-2 bg-[#2a302c] rounded overflow-hidden">
            <div className="h-full bg-[#00ff66]" style={{ width: `${Math.max(quotaPct, storageInfo.usage > 0 ? 2 : 0)}%` }} />
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-[#9aa49d]">
              {persistGranted === true ? 'Persistent storage granted — browser won’t evict your music under pressure.' : 'Tip: keep this app installed or request persistent storage so browsers keep downloads safe.'}
            </p>
            <button
              type="button"
              onClick={async () => {
                const ok = await persistStorage()
                pushToast(ok ? 'Persistent storage enabled — your offline music is protected.' : 'Browser kept standard storage policy (downloads still work normally).', ok ? 'ok' : 'info')
              }}
              className="h-11 px-4 border border-[#3b443e] hover:bg-[#262c28] rounded text-xs font-semibold flex items-center gap-2 cursor-pointer shrink-0"
            >
              <ShieldCheck className="w-4 h-4 text-[#00ff66]" /> Protect downloads
            </button>
          </div>
        </div>

        <div className="bg-[#1a1d1b] border border-[#2e3530] rounded-md p-5 flex flex-col justify-between">
          <div className="grid grid-cols-3 gap-2 text-center">
            <div>
              <p className="font-display text-3xl text-[#00ff66]">{fullCount}</p>
              <p className="font-mono-tech text-[10px] uppercase text-[#a4aea7]">Full audio</p>
            </div>
            <div>
              <p className="font-display text-3xl text-[#f4b970]">{previewCount}</p>
              <p className="font-mono-tech text-[10px] uppercase text-[#a4aea7]">30s prev</p>
            </div>
            <div>
              <p className="font-display text-2xl pt-1 text-[#eef3ef]">{formatBytes(totalBytes).replace(' ', '')}</p>
              <p className="font-mono-tech text-[10px] uppercase text-[#a4aea7]">Shown size</p>
            </div>
          </div>
          <button type="button" onClick={() => setConfirmClear(true)} disabled={!offlineTracks.some(t => offlineMap[t.audioKey]?.kind !== 'original')} className="mt-4 h-11 px-4 border border-[#ff6138]/35 text-[#ff8f73] hover:bg-[#ff6138]/10 rounded text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-40">
            <Eraser className="w-4 h-4" /> Clear downloaded audio
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="flex flex-wrap gap-2">
          {([
            ['all', 'All offline'],
            ['full', 'Full tracks & files'],
            ['file', 'My audio files'],
            ['preview', '30s previews'],
          ] as Array<[KindFilter, string]>).map(([k, label]) => (
            <button key={k} type="button" onClick={() => setKindFilter(k)} aria-pressed={kindFilter === k} className={`h-10 px-4 rounded-full text-xs font-bold cursor-pointer border ${kindFilter === k ? 'bg-[#00ff66] text-[#0d130f] border-[#00ff66]' : 'border-[#353d37] text-[#b8c2bb]'}`}>
              {label}
            </button>
          ))}
        </div>
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#7e8881]" />
          <input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Search offline tracks…" aria-label="Search offline tracks" className="w-full sm:w-60 h-11 pl-9 pr-3 bg-[#181b19] border border-[#323933] rounded text-sm" />
        </div>
      </div>

      {visible.length === 0 ? (
        <div className="py-16 text-center border border-[#2e3430] rounded bg-[#181b19]">
          <HardDrive className="w-10 h-10 text-[#4f5a52] mx-auto mb-3" />
          <p className="font-display text-2xl uppercase">Nothing in this shelf yet</p>
          <p className="text-sm text-[#a4aea7] mt-2">Download tracks from your playlists, browse the Full track vault, or import your own MP3s.</p>
          <a href="#/discover" className="mt-5 inline-flex h-12 px-6 items-center rounded-full bg-[#00ff66] text-[#0d130f] font-bold text-sm">Find full tracks</a>
        </div>
      ) : (
        <div className="border-t border-[#2a302c]">
          {visible.map((t, i) => {
            const info = offlineMap[t.audioKey]
            const isCur = currentTrack?.id === t.id
            return (
              <div key={t.audioKey} className={`flex items-center gap-3 px-2 sm:px-3 py-3 border-b border-[#242a26] ${isCur ? 'bg-[#1d241f]' : ''}`}>
                <button type="button" onClick={() => playTrack(t, visible, i)} aria-label={`Play ${t.title}`} className="flex-1 flex items-center gap-3 min-w-0 text-left cursor-pointer">
                  <Artwork track={t} className="w-12 h-12 rounded" />
                  <div className="min-w-0">
                    <p className={`font-semibold text-sm sm:text-base truncate ${isCur ? 'text-[#00ff66]' : ''}`}>{t.title}</p>
                    <p className="text-xs sm:text-sm text-[#a4aea7] truncate">{t.artist}</p>
                    <p className="font-mono-tech text-[10px] uppercase text-[#8f9992] mt-0.5">
                      <span className={info.kind === 'preview' ? 'text-[#f4b970]' : 'text-[#00ff66]'}>
                        {info.kind === 'preview' ? '30s preview' : info.kind === 'file' ? 'Your file' : info.kind === 'original' ? 'Crate original' : 'Full track'}
                      </span>
                      {' · '}{formatBytes(info.size)}{info.duration ? ` · ${formatTime(info.duration)}` : ''}
                    </p>
                  </div>
                </button>
                <button type="button" onClick={() => playTrack(t, visible, i)} aria-label={`Play ${t.title} offline`} className="w-11 h-11 flex items-center justify-center rounded-full bg-[#222824] hover:bg-[#2d352f] text-[#00ff66] cursor-pointer">
                  <Play className="w-4 h-4 fill-current ml-0.5" />
                </button>
                <button
                  type="button"
                  onClick={async () => { await removeOfflineAudio(t.audioKey); pushToast(`Removed offline audio for "${t.title}".`, 'info') }}
                  aria-label={`Remove offline audio for ${t.title}`}
                  className="w-11 h-11 flex items-center justify-center rounded text-[#9aa49d] hover:text-[#ff6138] hover:bg-[#ff6138]/10 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            )
          })}
        </div>
      )}

      <ModalShell open={confirmClear} onClose={() => setConfirmClear(false)} title="Clear downloaded audio?" maxWidth="max-w-md">
        <p className="text-sm text-[#c4cec7] leading-relaxed">This deletes all downloaded songs, previews, and uploaded audio files from this browser's storage (built-in Crate Originals are kept). Your playlist track lists stay intact.</p>
        <div className="mt-6 flex justify-end gap-3">
          <button type="button" onClick={() => setConfirmClear(false)} className="h-11 px-5 rounded border border-[#3b443e] font-semibold text-sm cursor-pointer">Cancel</button>
          <button type="button" onClick={async () => { await clearDownloadedAudio(); setConfirmClear(false); pushToast('Downloaded audio cleared from this device.', 'info') }} className="h-11 px-5 rounded bg-[#ff6138] text-[#140d0a] font-bold text-sm cursor-pointer">Clear downloads</button>
        </div>
      </ModalShell>
    </div>
  )
}
