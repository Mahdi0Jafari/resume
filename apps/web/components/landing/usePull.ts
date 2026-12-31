'use client'

import { useEffect, useRef, type RefObject } from 'react'

// Less than this is a tap with an unsteady finger.
const START_PX = 10
// A spring with little friction: he swings back and wobbles, like paper on a stick.
const STIFFNESS = 150
const FRICTION = 7
// While held he keeps up with the finger, just a touch behind.
const HELD_STIFFNESS = 420
const HELD_FRICTION = 34

const LEAN_DEG = 11
const SHIFT = 0.13 // of his width
const BEND_DEG = 6

// Turned back this many times without a rest, over a good distance each way.
const TURNS = 4
const TURN_PX = 60
const WAVE_MS = 600

type Handlers = {
  /** `pull` runs from -1 (far left) to 1 (far right). */
  onPull: (pull: number) => void
  onRelease: (strength: number) => void
  onWave: () => void
}

/** Lets a finger (or a mouse) drag him sideways, from anywhere on the page. */
export function usePull(ref: RefObject<HTMLElement | null>, handlers: Handlers) {
  const latest = useRef(handlers)
  useEffect(() => {
    latest.current = handlers
  })

  useEffect(() => {
    const still = window.matchMedia('(prefers-reduced-motion: reduce)')
    let start: { id: number; x: number; y: number } | null = null
    let held = false
    let target = 0
    let at = 0
    let speed = 0
    let frame = 0
    let before = 0
    let wave = { dir: 0, edge: 0, turns: 0, time: 0 }

    const draw = (now: number) => {
      // Small fixed steps keep the spring steady on slow phones.
      let left = Math.min((now - before) / 1000, 0.05)
      before = now
      while (left > 0) {
        const dt = Math.min(left, 1 / 240)
        const [k, c] = held ? [HELD_STIFFNESS, HELD_FRICTION] : [STIFFNESS, FRICTION]
        speed += ((target - at) * k - speed * c) * dt
        at += speed * dt
        left -= dt
      }
      const el = ref.current
      if (!el) return
      if (!held && Math.abs(at) < 0.002 && Math.abs(speed) < 0.02) {
        at = speed = frame = 0
        el.style.transform = ''
        return
      }
      const bend = Math.max(-1, Math.min(1, speed / 8)) * BEND_DEG
      el.style.transform = `translateX(${at * SHIFT * 100}%) rotate(${at * LEAN_DEG}deg) skewX(${bend}deg)`
      frame = requestAnimationFrame(draw)
    }

    const run = () => {
      if (frame || still.matches) return
      before = performance.now()
      frame = requestAnimationFrame(draw)
    }

    const onDown = (e: PointerEvent) => {
      const from = e.target as Element | null
      // Links have their own drag.
      if (start || e.button !== 0 || !from?.closest('.landing-shell') || from.closest('a')) return
      start = { id: e.pointerId, x: e.clientX, y: e.clientY }
      wave = { dir: 0, edge: e.clientX, turns: 0, time: 0 }
    }

    const onMove = (e: PointerEvent) => {
      if (!start || e.pointerId !== start.id) return
      const dx = e.clientX - start.x
      if (!held) {
        if (Math.abs(dx) < START_PX || Math.abs(dx) < Math.abs(e.clientY - start.y)) return
        held = true
        run()
      }
      const width = ref.current?.offsetWidth || 300
      // Gives easily at first, then less and less.
      target = Math.tanh(dx / (width * 0.5))
      latest.current.onPull(target)

      const step = e.clientX - wave.edge
      if (step * wave.dir > 0) wave.edge = e.clientX
      else if (Math.abs(step) > TURN_PX) {
        const now = performance.now()
        const quick = now - wave.time < WAVE_MS
        wave = { dir: Math.sign(step), edge: e.clientX, turns: quick ? wave.turns + 1 : 0, time: now }
        if (wave.turns >= TURNS) {
          wave.turns = 0
          latest.current.onWave()
        }
      }
    }

    const onUp = (e: PointerEvent) => {
      if (!start || e.pointerId !== start.id) return
      start = null
      if (!held) return
      held = false
      latest.current.onRelease(Math.max(Math.abs(target), Math.min(1, Math.abs(speed) / 6)))
      target = 0
      // A mouse also clicks whatever it lets go of; dragging him isn't a tap.
      const swallow = (click: MouseEvent) => {
        click.preventDefault()
        click.stopPropagation()
      }
      window.addEventListener('click', swallow, { capture: true, once: true })
      setTimeout(() => window.removeEventListener('click', swallow, true), 0)
    }

    window.addEventListener('pointerdown', onDown)
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('pointerdown', onDown)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
    }
  }, [ref])
}
