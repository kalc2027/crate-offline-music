import { useState } from 'react'
import { Play, Shuffle, ArrowUpRight, LayoutGrid, Layers, Download, Upload, Disc3, FileMusic, HardDrive, Plus } from 'lucide-react'
import { useLibrary } from '../context/LibraryContext'
import { usePlayer } from '../context/PlayerContext'
import { accentHex } from '../data/accents'
import { formatBytes } from '../lib/utils'
import { CrateStack } from '../components/CrateStack'
import { PlaylistCover } from '../components/PlaylistCover'
import { Artwork } from '../components/Artwork'


export function HomeView({ onOpenPlaylist }: { onOpenPlaylist: (id: string) => void }) {
  const { playlists, offlineMap, storageInfo } = useLibrary()
  const { playAll, currentTrack, isPlaying } = usePlayer()
  const [mode, setMode] = useState<'grid' | 'crate'>('grid')

  const originals = playlists.find(p => p.source === 'originals')
  const offlineCount = Object.keys(offlineMap).length
  const userPlaylists = playlists.filter(p => p.source !== 'originals')

  return (
    <div>
      {/* Hero */}
      <section className="px-4 sm:px-8 pt-6 sm:pt-10 pb-8 max-w-[1500px] mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          <div className="lg:col-span-7">
            <div className="inline-flex items-center gap-2 border border-[#343c36] px-3 py-1.5 rounded-full mb-6 bg-[#1a1e1b]">
              <span className="w-2 h-2 rounded-full bg-[#00ff66] animate-pulse" />
              <span className="font-mono-tech text-[11px] uppercase tracking-widest text-[#c8d2cb]">Public offline music player · runs in your browser</span>
            </div>
            <h1 className="font-display uppercase text-[54px] sm:text-[88px] xl:text-[104px] leading-[0.92] tracking-tight text-[#f1f5f2]">
              Bring the<br />
              <span className="text-[#00ff66]">playlist.</span><br />
              Ditch the ads.
            </h1>
            <p className="mt-6 text-base sm:text-lg text-[#b3beb6] max-w-xl leading-relaxed">
              Send playlists from Spotify, Apple Music, YouTube Music or Deezer — then store playable audio right on your device. Your MP3s, full indie tracks, and licensed previews play offline with zero interruptions.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <a href="#/import" className="h-13 px-7 py-3.5 rounded-full bg-[#00ff66] hover:bg-[#3dff86] text-[#0d130f] font-bold text-sm uppercase tracking-wide inline-flex items-center gap-2 cursor-pointer transition-colors">
                <Download className="w-4 h-4" /> Import playlist
              </a>
              <a href="#/discover" className="h-13 px-6 py-3.5 rounded-full border border-[#3c453f] hover:bg-[#222823] text-[#eef3ef] font-semibold text-sm inline-flex items-center gap-2 cursor-pointer transition-colors">
                <Disc3 className="w-4 h-4 text-[#8fceee]" /> Find full tracks
              </a>
            </div>

            <div className="mt-10 grid grid-cols-3 max-w-lg border-t border-[#2c322e] pt-5 gap-4">
              <div>
                <p className="font-display text-3xl sm:text-4xl text-[#eef3ef]">{userPlaylists.length}</p>
                <p className="font-mono-tech text-[10px] sm:text-[11px] uppercase tracking-wider text-[#8f9992]">Your playlists</p>
              </div>
              <div>
                <p className="font-display text-3xl sm:text-4xl text-[#00ff66]">{offlineCount}</p>
                <p className="font-mono-tech text-[10px] sm:text-[11px] uppercase tracking-wider text-[#8f9992]">Saved offline</p>
              </div>
              <div>
                <p className="font-display text-3xl sm:text-4xl text-[#eef3ef]">{formatBytes(storageInfo.usage).replace(' ', '')}</p>
                <p className="font-mono-tech text-[10px] sm:text-[11px] uppercase tracking-wider text-[#8f9992]">On-device data</p>
              </div>
            </div>
          </div>

          {/* Live vinyl feature card */}
          <div className="lg:col-span-5">
            <div className="relative bg-[#1b1f1c] border border-[#303732] p-6 sm:p-8 rounded-md overflow-hidden">
              <div className="absolute inset-x-0 top-0 h-1.5 grid grid-cols-12" aria-hidden="true">
                {Array.from({ length: 12 }).map((_, i) => <div key={i} className={i % 2 === 0 ? 'bg-[#00ff66]' : 'bg-[#141615]'} />)}
              </div>
              <div className="flex items-center justify-between font-mono-tech text-[11px] uppercase tracking-widest text-[#a4aea7] mt-1 mb-6">
                <span>{currentTrack ? 'Now on the deck' : 'Offline ready out of the box'}</span>
                <span className="text-[#00ff66]">33 RPM</span>
              </div>

              <div className="max-w-[270px] sm:max-w-[310px] mx-auto">
                <Artwork
                  track={currentTrack ?? originals?.tracks[0] ?? { title: 'Crate', artist: 'CRATE', audioKey: 'none' }}
                  vinyl
                  playing={isPlaying}
                  accent="acid"
                  priority
                />
              </div>

              <div className="mt-8 flex items-end justify-between gap-4">
                <div className="min-w-0">
                  <p className="font-display text-2xl sm:text-3xl uppercase leading-none truncate">
                    {currentTrack ? currentTrack.title : originals?.name ?? 'Crate Originals'}
                  </p>
                  <p className="text-sm text-[#a4aea7] mt-1 truncate">
                    {currentTrack ? currentTrack.artist : '4 original tracks already stored on this device'}
                  </p>
                </div>
                {originals && originals.tracks.length > 0 && (
                  <button
                    type="button"
                    onClick={() => playAll(originals.tracks, true)}
                    className="h-12 px-5 rounded-full bg-[#eef3ef] text-[#141615] hover:bg-[#00ff66] font-bold text-xs uppercase tracking-wider inline-flex items-center gap-2 shrink-0 cursor-pointer transition-colors"
                  >
                    <Shuffle className="w-4 h-4" /> Shuffle
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Ticker */}
      <div className="border-y border-[#2c322e] bg-[#00ff66] text-[#0d130f] overflow-hidden py-2.5" aria-hidden="true">
        <div className="ticker-track font-mono-tech text-xs font-bold uppercase tracking-widest">
          {[0, 1].map(n => (
            <div key={n} className="flex items-center shrink-0">
              {Array.from({ length: 8 }).map((_, i) => (
                <span key={i} className="px-6">Offline playback ■ Your own MP3s ■ Full tracks via Audius ■ Import from Spotify · Apple · YouTube ■ No ads on local audio ■</span>
              ))}
            </div>
          ))}
        </div>
      </div>

      {/* Playlists */}
      <section id="playlists" className="px-4 sm:px-8 py-10 max-w-[1500px] mx-auto">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
          <div>
            <h2 className="font-display text-4xl sm:text-5xl uppercase leading-none">Your crate</h2>
            <p className="text-sm text-[#a4aea7] mt-2">Playlists live in your browser. Tap a sleeve to open it.</p>
          </div>
          <div className="flex items-center gap-2">
            <div className="inline-flex border border-[#353d37] rounded-full p-1 bg-[#1a1e1b]">
              <button type="button" onClick={() => setMode('grid')} aria-pressed={mode === 'grid'} className={`h-10 px-4 rounded-full flex items-center gap-2 text-xs font-bold uppercase cursor-pointer ${mode === 'grid' ? 'bg-[#eef3ef] text-[#141615]' : 'text-[#a4aea7]'}`}>
                <LayoutGrid className="w-3.5 h-3.5" /> Grid
              </button>
              <button type="button" onClick={() => setMode('crate')} aria-pressed={mode === 'crate'} className={`h-10 px-4 rounded-full flex items-center gap-2 text-xs font-bold uppercase cursor-pointer ${mode === 'crate' ? 'bg-[#eef3ef] text-[#141615]' : 'text-[#a4aea7]'}`}>
                <Layers className="w-3.5 h-3.5" /> Crate
              </button>
            </div>
            <a href="#/import" className="h-12 px-4 rounded-full bg-[#00ff66] text-[#0d130f] font-bold text-xs uppercase flex items-center gap-1.5 cursor-pointer">
              <Plus className="w-4 h-4" /> New
            </a>
          </div>
        </div>

        {mode === 'crate' ? (
          <CrateStack playlists={playlists} onOpen={onOpenPlaylist} />
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4 sm:gap-6">
            {playlists.map(p => {
              const hex = accentHex(p.accent)
              const offlineN = p.tracks.filter(t => offlineMap[t.audioKey]).length
              return (
                <div key={p.id} className="group flex flex-col bg-[#1a1d1b] border border-[#2b312d] rounded-md overflow-hidden hover:border-[#4b564e] transition-colors">
                  <button type="button" onClick={() => onOpenPlaylist(p.id)} className="relative text-left cursor-pointer block w-full">
                    <div className="aspect-square overflow-hidden">
                      <PlaylistCover playlist={p} className="w-full h-full transition-transform duration-300 group-hover:scale-[1.03]" />
                    </div>
                    <span className="absolute top-2.5 left-2.5 px-2 py-1 bg-[#141615]/90 font-mono-tech text-[10px] uppercase tracking-wider rounded-sm" style={{ color: hex }}>
                      {p.source}
                    </span>
                  </button>
                  <div className="p-3.5 flex flex-col flex-1">
                    <button type="button" onClick={() => onOpenPlaylist(p.id)} className="text-left cursor-pointer min-w-0">
                      <h3 className="font-bold text-sm sm:text-base leading-snug line-clamp-2 hover:underline" style={{ textDecorationColor: hex }}>{p.name}</h3>
                    </button>
                    <p className="font-mono-tech text-[11px] text-[#98a29b] mt-1.5">
                      {p.tracks.length} tracks · <span className={offlineN > 0 ? 'text-[#00ff66]' : ''}>{offlineN} offline</span>
                    </p>
                    <div className="mt-3 flex items-center justify-between gap-2 pt-2 border-t border-[#272c29]">
                      <button type="button" onClick={() => onOpenPlaylist(p.id)} className="h-10 flex items-center gap-1 text-xs font-semibold text-[#cfd8d2] hover:text-white cursor-pointer">
                        Open <ArrowUpRight className="w-3.5 h-3.5" />
                      </button>
                      {p.tracks.length > 0 && (
                        <button type="button" onClick={() => playAll(p.tracks, true)} aria-label={`Play ${p.name}`} className="w-10 h-10 rounded-full flex items-center justify-center text-[#101512] cursor-pointer transition-transform active:scale-95" style={{ background: hex }}>
                          <Play className="w-4 h-4 fill-current ml-0.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </section>

      {/* How offline works */}
      <section className="px-4 sm:px-8 pb-12 max-w-[1500px] mx-auto">
        <div className="border-t border-[#2e3430] pt-8">
          <h2 className="font-display text-3xl sm:text-4xl uppercase mb-2">How music gets offline</h2>
          <p className="text-sm text-[#a4aea7] max-w-3xl mb-6">
            Streaming services protect their full tracks with DRM, so no website can legally rip full songs from them. Crate gives you three legitimate ways to listen offline without ads:
          </p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-5 bg-[#1a1d1b] border border-[#2e3430] rounded-md">
              <FileMusic className="w-6 h-6 text-[#f4b970] mb-3" />
              <h3 className="font-bold text-base">1. Match music you own</h3>
              <p className="text-sm text-[#a4aea7] mt-1.5 leading-relaxed">Drop your MP3, FLAC, M4A or WAV files into a playlist. Crate reads their tags and auto-matches them to the imported track names — full length, offline, forever.</p>
            </div>
            <div className="p-5 bg-[#1a1d1b] border border-[#2e3430] rounded-md">
              <Disc3 className="w-6 h-6 text-[#8fceee] mb-3" />
              <h3 className="font-bold text-base">2. Download full indie tracks</h3>
              <p className="text-sm text-[#a4aea7] mt-1.5 leading-relaxed">Search Audius for full-length songs from independent artists and remixes. One tap saves the MP3 into your browser for offline playback.</p>
            </div>
            <div className="p-5 bg-[#1a1d1b] border border-[#2e3430] rounded-md">
              <HardDrive className="w-6 h-6 text-[#00ff66] mb-3" />
              <h3 className="font-bold text-base">3. Save 30s licensed previews</h3>
              <p className="text-sm text-[#a4aea7] mt-1.5 leading-relaxed">For commercial hits we match artwork and Apple/iTunes 30-second previews. Save them offline as previews — always labeled so you know what you have.</p>
            </div>
          </div>
          <p className="font-mono-tech text-[11px] text-[#8b958e] mt-5 flex flex-wrap items-center gap-2">
            <Upload className="w-3.5 h-3.5" /> Stored locally in IndexedDB on this browser only · not synced across devices · clearing browser site data removes saved audio.
          </p>
        </div>
      </section>
    </div>
  )
}
