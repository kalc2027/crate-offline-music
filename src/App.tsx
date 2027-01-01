import { useEffect, useState } from 'react'
import { Home, Download, Disc3, HardDrive, Plus, WifiOff } from 'lucide-react'
import { useLibrary } from './context/LibraryContext'
import { useHashRoute, go } from './lib/router'
import { HomeView } from './views/HomeView'
import { ImportView } from './views/ImportView'
import { PlaylistView } from './views/PlaylistView'
import { DiscoverView } from './views/DiscoverView'
import { OfflineView } from './views/OfflineView'
import { PlayerBar } from './components/PlayerBar'
import { NowPlayingSheet } from './components/NowPlayingSheet'
import { AudiusMatchModal } from './components/AudiusMatchModal'
import { accentHex } from './data/accents'
import { formatBytes } from './lib/utils'
import type { Track } from './types/music'

function LogoMark() {
  return (
    <span className="w-9 h-9 rounded-md bg-[#00ff66] flex items-end justify-center gap-[3px] pb-[8px] shrink-0" aria-hidden="true">
      <span className="w-[4px] h-3 bg-[#141615]" />
      <span className="w-[4px] h-5 bg-[#141615]" />
      <span className="w-[4px] h-2.5 bg-[#141615]" />
      <span className="w-[4px] h-4 bg-[#141615]" />
    </span>
  )
}

export default function App() {
  const route = useHashRoute()
  const { playlists, offlineMap, storageInfo } = useLibrary()
  const [audiusModal, setAudiusModal] = useState<{ query: string; track?: Track } | null>(null)
  const [online, setOnline] = useState(navigator.onLine)

  useEffect(() => {
    const on = () => setOnline(true)
    const off = () => setOnline(false)
    window.addEventListener('online', on)
    window.addEventListener('offline', off)
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off) }
  }, [])

  const openFindAudius = (t: Track) => {
    setAudiusModal({ query: t.artist && t.artist !== 'Unknown Artist' ? `${t.title} ${t.artist}` : t.title, track: t })
  }

  const offlineCount = Object.keys(offlineMap).length

  const navItems = [
    { href: '#/', label: 'Home', icon: Home, active: route.page === 'home' },
    { href: '#/import', label: 'Import', icon: Download, active: route.page === 'import' },
    { href: '#/discover', label: 'Full tracks', icon: Disc3, active: route.page === 'discover' },
    { href: '#/offline', label: 'Offline', icon: HardDrive, active: route.page === 'offline' },
  ]

  return (
    <div className="min-h-dvh bg-[#141615] text-[#eef3ef]">
      {/* Desktop sidebar */}
      <aside className="hidden md:flex fixed left-0 top-0 bottom-24 w-60 lg:w-64 flex-col bg-[#111411] border-r border-[#2b312d] z-30">
        <a href="#/" className="flex items-center gap-3 px-5 h-20 shrink-0 border-b border-[#232925]">
          <LogoMark />
          <div>
            <span className="font-display text-3xl leading-none tracking-wide">CRATE</span>
            <span className="block font-mono-tech text-[9px] uppercase tracking-widest text-[#00ff66] mt-0.5">Offline music</span>
          </div>
        </a>

        <nav className="px-3 py-4 space-y-1 shrink-0" aria-label="Main navigation">
          {navItems.map(item => (
            <a
              key={item.href}
              href={item.href}
              aria-current={item.active ? 'page' : undefined}
              className={`h-12 px-3 rounded flex items-center justify-between gap-3 text-sm font-semibold transition-colors ${item.active ? 'bg-[#00ff66] text-[#0d130f]' : 'text-[#c4cec7] hover:bg-[#1e2320] hover:text-white'}`}
            >
              <span className="flex items-center gap-3"><item.icon className="w-4 h-4" /> {item.label}</span>
              {item.label === 'Offline' && offlineCount > 0 && (
                <span className={`font-mono-tech text-[11px] px-1.5 py-0.5 rounded ${item.active ? 'bg-[#0d130f]/15 text-[#0d130f]' : 'bg-[#252b27] text-[#00ff66]'}`}>{offlineCount}</span>
              )}
            </a>
          ))}
        </nav>

        <div className="px-5 pt-2 pb-2 flex items-center justify-between shrink-0">
          <span className="font-mono-tech text-[10px] uppercase tracking-widest text-[#7f8982]">Your crate</span>
          <a href="#/import" aria-label="Import a new playlist" className="w-8 h-8 flex items-center justify-center text-[#a4aea7] hover:text-[#00ff66] rounded">
            <Plus className="w-4 h-4" />
          </a>
        </div>
        <div className="flex-1 overflow-y-auto px-3 space-y-0.5 pb-4">
          {playlists.map(p => {
            const active = route.page === 'playlist' && route.playlistId === p.id
            return (
              <a
                key={p.id}
                href={`#/playlist/${encodeURIComponent(p.id)}`}
                aria-current={active ? 'page' : undefined}
                className={`min-h-[44px] px-3 py-2 rounded flex items-center gap-2.5 text-xs font-medium transition-colors ${active ? 'bg-[#242b26] text-white' : 'text-[#a4aea7] hover:bg-[#1a1f1b] hover:text-white'}`}
              >
                <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: accentHex(p.accent) }} />
                <span className="truncate flex-1">{p.name}</span>
              </a>
            )
          })}
        </div>

        <div className="px-5 py-4 border-t border-[#232925] shrink-0">
          <p className="font-mono-tech text-[10px] uppercase tracking-wider text-[#8b958e]">On-device storage</p>
          <p className="font-mono-tech text-xs text-[#eef3ef] mt-1">{formatBytes(storageInfo.usage)} used</p>
          <p className="text-[11px] text-[#79837c] mt-1 leading-snug">Audio stays in this browser. No account needed.</p>
        </div>
      </aside>

      {/* Mobile header */}
      <header className="md:hidden sticky top-0 z-30 bg-[#141615]/95 backdrop-blur border-b border-[#2b312d] px-4 h-16 flex items-center justify-between" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
        <a href="#/"><div className="flex items-center gap-2.5">
          <LogoMark />
          <span className="font-display text-2xl tracking-wide">CRATE</span>
        </div></a>
        <div className="flex items-center gap-2">
          <a href="#/offline" className="h-11 px-3 rounded-full bg-[#1d231f] border border-[#2f3731] flex items-center gap-1.5 font-mono-tech text-[11px] text-[#00ff66]">
            <HardDrive className="w-3.5 h-3.5" /> {offlineCount}
          </a>
          <a href="#/import" aria-label="Import playlist" className="w-11 h-11 flex items-center justify-center rounded-full bg-[#00ff66] text-[#0d130f]">
            <Plus className="w-5 h-5" />
          </a>
        </div>
      </header>

      <main className="md:ml-60 lg:ml-64 pb-44 md:pb-32 min-h-dvh">
        {!online && (
          <div className="px-4 py-2.5 bg-[#f4b970]/15 border-b border-[#f4b970]/30 text-[#f4b970] text-xs font-mono-tech flex items-center gap-2">
            <WifiOff className="w-4 h-4 shrink-0" /> You’re offline. Everything in Offline vault plays normally.
          </div>
        )}

        {route.page === 'home' && <HomeView onOpenPlaylist={id => go(`#/playlist/${encodeURIComponent(id)}`)} />}
        {route.page === 'import' && <ImportView />}
        {route.page === 'discover' && <DiscoverView />}
        {route.page === 'offline' && <OfflineView />}
        {route.page === 'playlist' && route.playlistId && <PlaylistView playlistId={route.playlistId} onFindAudius={openFindAudius} />}
      </main>

      {/* Mobile bottom nav */}
      <nav aria-label="Mobile navigation" className="md:hidden fixed left-0 right-0 bottom-0 z-40 bg-[#111411] border-t border-[#2b312d] grid grid-cols-4" style={{ height: 'calc(4rem + env(safe-area-inset-bottom))', paddingBottom: 'env(safe-area-inset-bottom)' }}>
        {[
          { href: '#/', label: 'Home', icon: Home, active: route.page === 'home' },
          { href: '#/import', label: 'Import', icon: Download, active: route.page === 'import' },
          { href: '#/discover', label: 'Vault', icon: Disc3, active: route.page === 'discover' },
          { href: '#/offline', label: 'Offline', icon: HardDrive, active: route.page === 'offline' },
        ].map(item => (
          <a key={item.href} href={item.href} aria-current={item.active ? 'page' : undefined} className={`flex flex-col items-center justify-center gap-1 min-h-[64px] font-mono-tech text-[10px] uppercase ${item.active ? 'text-[#00ff66]' : 'text-[#98a29b]'}`}>
            <item.icon className="w-5 h-5" />
            {item.label}
          </a>
        ))}
      </nav>

      <PlayerBar />
      <NowPlayingSheet onFindAudius={openFindAudius} />
      <AudiusMatchModal
        open={!!audiusModal}
        initialQuery={audiusModal?.query ?? ''}
        targetTrack={audiusModal?.track}
        onClose={() => setAudiusModal(null)}
      />
    </div>
  )
}
