import { useEffect, useRef } from 'react'
import { usePlayer } from '../context/PlayerContext'

export function SpectrumBars({ active, bars = 36, color = '#00ff66' }: { active: boolean; bars?: number; color?: string }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const { getAnalyser } = usePlayer()

  useEffect(() => {
    if (!active) return
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    let raf = 0
    const draw = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      const w = canvas.clientWidth
      const h = canvas.clientHeight
      if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
        canvas.width = Math.floor(w * dpr)
        canvas.height = Math.floor(h * dpr)
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, w, h)
      const analyser = getAnalyser()
      const data = new Uint8Array(analyser ? analyser.frequencyBinCount : bars)
      if (analyser) analyser.getByteFrequencyData(data)
      const gap = 3
      const bw = (w - gap * (bars - 1)) / bars
      for (let i = 0; i < bars; i++) {
        const v = analyser ? data[Math.floor(i * (data.length * 0.7) / bars)] / 255 : 0.12 + ((i * 7) % 5) * 0.04
        const bh = Math.max(4, v * h)
        ctx.fillStyle = color
        ctx.globalAlpha = 0.35 + v * 0.65
        ctx.fillRect(i * (bw + gap), h - bh, bw, bh)
      }
      raf = requestAnimationFrame(draw)
    }
    draw()
    return () => cancelAnimationFrame(raf)
  }, [active, bars, color, getAnalyser])

  return <canvas ref={canvasRef} className="w-full h-14" aria-hidden="true" />
}
