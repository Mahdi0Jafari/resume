'use client'

import { useEffect, useRef } from 'react'

const COLORS = ['rgba(255,46,85,0.6)', 'rgba(0,190,215,0.55)', 'rgba(26,29,33,0.3)']

export type Hit = { id: number; strong: boolean }

type Props = {
  /** A reaction worth a glitch of its own. */
  hit: Hit

  /** A new value fires a burst. */
  pulse: string
  /** Also fire a burst every few seconds. */
  ambient: boolean
}

/** Glitch slices drawn behind the character, so they never cross the face. */
export default function GlitchAura({ pulse, ambient, hit }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const burstRef = useRef<(ticks?: number, bars?: number) => void>(() => {})

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    let frame: ReturnType<typeof setInterval> | undefined

    burstRef.current = (duration = 8, bars = 16) => {
      clearInterval(frame)
      const w = (canvas.width = canvas.clientWidth)
      const h = (canvas.height = canvas.clientHeight)
      let ticks = duration

      frame = setInterval(() => {
        ctx.clearRect(0, 0, w, h)
        if (--ticks <= 0) return clearInterval(frame)

        for (let i = 0; i < bars; i++) {
          const width = w * (0.04 + Math.random() * 0.2)
          // Alternate sides, hugging the silhouette.
          const offset = w * (0.08 + Math.random() * 0.2)
          const x = i % 2 ? offset : w - offset - width
          ctx.fillStyle = COLORS[Math.floor(Math.random() * COLORS.length)]
          ctx.fillRect(x, Math.random() * h * 0.85, width, 2 + Math.random() * 7)
        }
      }, 55)
    }

    return () => {
      clearInterval(frame)
      burstRef.current = () => {}
    }
  }, [])

  useEffect(() => burstRef.current(), [pulse])

  useEffect(() => {
    if (hit.id) burstRef.current(hit.strong ? 22 : 5, hit.strong ? 30 : 14)
  }, [hit])

  useEffect(() => {
    if (!ambient) return
    const timer = setInterval(() => burstRef.current(), 3200)
    return () => clearInterval(timer)
  }, [ambient])

  return <canvas ref={canvasRef} className="character-aura" aria-hidden />
}
