import { useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Play, ArrowUpRight, Layers } from 'lucide-react'
import type { Playlist } from '../types/music'
import { accentHex } from '../data/accents'
import { makeCoverDataUri } from '../data/covers'
import { useLibrary } from '../context/LibraryContext'
import { usePlayer } from '../context/PlayerContext'

export function CrateStack({ playlists, onOpen }: { playlists: Playlist[]; onOpen: (id: string) => void }) {
  const { getCoverUrl } = useLibrary()
  const { playAll } = usePlayer()
  const [active, setActive] = useState(0)
  const touchX = useRef<number | null>(null)

  useEffect(() => {
    if (active >= playlists.length) setActive(0)
  }, [playlists.length, active])

  if (!playlists.length) return null
  const current = playlists[active] ?? playlists[0]
  const hex = accentHex(current.accent)

  return (
    <div className="relative bg-[#1a1d1b] border border-[#2e3330] p-5 sm:p-8 overflow-hidden">
      <div className="flex items-center justify-between gap-4 mb-4">
        <span className="font-mono-tech text-xs uppercase tracking-widest text-[#a4aea7] flex items-center gap-2">
          <Layers className="w-3.5 h-3.5" style={{ color: hex }} /> Crate browser
        </span>
        <span className="font-mono-tech text-xs text-[#a4aea7]">
          {String(active + 1).padStart(2, '0')} / {String(playlists.length).padStart(2, '0')}
        </span>
      </div>

      <div
        className="crate-perspective relative h-[270px] sm:h-[330px] mx-auto max-w-[440px] select-none touch-pan-y"
        onTouchStart={e => { touchX.current = e.touches[0].clientX }}
        onTouchEnd={e => {
          if (touchX.current === null) return
          const dx = e.changedTouches[0].clientX - touchX.current
          if (Math.abs(dx) > 45) {
            setActive(i => (dx < 0 ? (i + 1) % playlists.length : (i - 1 + playlists.length) % playlists.length))
          }
          touchX.current = null
        }}
      >
        {playlists.map((p, i) => {
          const len = playlists.length
          const rel = (i - active + len) % len
          const visible = rel < 5 || rel > len - 3
          const front = rel === 0
          const depth = rel < 5 ? rel : rel - len
          const absDepth = Math.abs(depth)
          const yOff = front ? 22 : depth > 0 ? -rel * 24 + 22 : -rel * 30 + 22
          const xOff = front ? 0 : depth > 0 ? rel * 26 : rel * 34
          const rotate = front ? -3 : depth * 3.5
          const cover = p.coverUrl || p.tracks[0] ? (p.coverUrl || getCoverUrl(p.tracks[0])) : makeCoverDataUri(p.name, 'CRATE', accentHex(p.accent))
          const color = accentHex(p.accent)
          return (
            <div
              key={p.id}
              className="crate-card absolute left-1/2 top-1/2 w-[220px] h-[220px] sm:w-[270px] sm:h-[270px] -ml-[110px] -mt-[110px] sm:-ml-[135px] sm:-mt-[135px]"
              style={{
                transform: `translate3d(${xOff}px, ${yOff}px, ${-absDepth * 35}px) rotate(${rotate}deg)`,
                zIndex: 30 - (front ? 0 : rel + 1),
                opacity: visible ? (front ? 1 : 0.88 - absDepth * 0.14) : 0,
                pointerEvents: visible ? 'auto' : 'none',
              }}
            >
              <button
                type="button"
                onClick={() => front ? onOpen(p.id) : setActive(i)}
                aria-label={front ? `Open playlist ${p.name}` : `Bring ${p.name} to front`}
                className="relative w-full h-full text-left cursor-pointer group block"
              >
                {/* Vinyl peeking out */}
                <div
                  className={`absolute top-[6%] -right-[22%] w-[86%] h-[86%] rounded-full transition-transform duration-300 ${front ? 'group-hover:translate-x-3' : ''}`}
                  style={{ background: '#0c0e0d', border: '6px solid #0c0e0d', boxShadow: '0 14px 30px rgba(0,0,0,0.5)' }}
                  aria-hidden="true"
                >
                  <div className="w-full h-full rounded-full flex items-center justify-center" style={{ background: `radial-gradient(circle, ${color} 0 24%, #111 24% 26%, transparent 26%), repeating-radial-gradient(circle, #141615 0 3px, #1c1f1d 3px 5px)` }}>
                    <div className="w-5 h-5 rounded-full bg-[#141615]" />
                  </div>
                </div>
                <img
                  src={cover}
                  alt=""
                  className="relative z-10 w-full h-full object-cover border-4 shadow-2xl"
                  style={{ borderColor: color, background: '#222' }}
                />
                <div className="absolute left-0 right-0 bottom-0 z-20 px-3 py-2 bg-[#141615]/90 flex items-center justify-between gap-2">
                  <span className="font-display text-lg uppercase truncate" style={{ color }}>{p.name}</span>
                  <span className="font-mono-tech text-[11px] text-[#eef3ef] shrink-0">{p.tracks.length}</span>
                </div>
              </button>
            </div>
          )
        })}
      </div>

      <div className="mt-4 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="font-mono-tech text-[11px] uppercase tracking-widest text-[#a4aea7]">Playlist {String(active + 1).padStart(3, '0')} · {current.source.toUpperCase()}</p>
          <h3 className="font-display text-3xl sm:text-4xl uppercase leading-none mt-1 truncate">{current.name}</h3>
          <p className="font-mono-tech text-xs text-[#a4aea7] mt-2">{current.tracks.length} tracks · swipe or use arrows</p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button type="button" onClick={() => setActive(i => (i - 1 + playlists.length) % playlists.length)} aria-label="Previous crate item" className="w-11 h-11 flex items-center justify-center border border-[#3a413c] hover:bg-[#282d29] rounded cursor-pointer">
            <ChevronLeft className="w-5 h-5" />
          </button>
          <button type="button" onClick={() => setActive(i => (i + 1) % playlists.length)} aria-label="Next crate item" className="w-11 h-11 flex items-center justify-center border border-[#3a413c] hover:bg-[#282d29] rounded cursor-pointer">
            <ChevronRight className="w-5 h-5" />
          </button>
          {current.tracks.length > 0 && (
            <button type="button" onClick={() => playAll(current.tracks, true)} aria-label={`Shuffle play ${current.name}`} className="h-11 px-4 flex items-center gap-2 rounded font-semibold text-sm cursor-pointer text-[#141615]" style={{ background: hex }}>
              <Play className="w-4 h-4 fill-current" /> Play
            </button>
          )}
          <button type="button" onClick={() => onOpen(current.id)} className="h-11 px-4 flex items-center gap-1.5 rounded font-semibold text-sm border border-[#3a413c] hover:bg-[#282d29] cursor-pointer">
            Open <ArrowUpRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  )
}
