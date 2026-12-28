'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import type { Eyes, Mouth } from '@/components/landing/Character'

export type Spot = 'hair' | 'nose' | 'chin' | 'belly'

type Frame = { eyes: Eyes; mouth: Mouth; ms: number }

const GIGGLE: Frame[] = [{ eyes: 'smile', mouth: 'smile', ms: 1100 }]
const LAUGH: Frame[] = [{ eyes: 'laugh', mouth: 'laugh', ms: 1600 }]
const BOOP: Frame[] = [
  { eyes: 'wide', mouth: 'o', ms: 500 },
  { eyes: 'smile', mouth: 'smile', ms: 900 },
]
const HAIR: Frame[] = [{ eyes: 'think', mouth: 'rest', ms: 1300 }]

/** How he answers being poked and tickled. */
export function useReactions(onGlitch: (strong: boolean) => void) {
  const [frame, setFrame] = useState<Frame | null>(null)
  const [shake, setShake] = useState<'' | 'giggle' | 'laugh'>('')
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])
  const busyUntil = useRef(0)
  const lastTickle = useRef(0)
  const stroke = useRef({ x: 0, dir: 0, turns: 0, at: 0 })

  const clear = () => timers.current.forEach(clearTimeout)
  useEffect(() => clear, [])

  const play = useCallback((frames: Frame[], shaking: '' | 'giggle' | 'laugh' = '') => {
    clear()
    setShake(shaking)
    // Glitch only at the peaks: a real laugh, or the surprise of a boop.
    if (frames === LAUGH) onGlitch(true)
    if (frames === BOOP) onGlitch(false)
    let at = 0
    timers.current = frames.map((next) => {
      const timer = setTimeout(() => setFrame(next), at)
      at += next.ms
      return timer
    })
    timers.current.push(
      setTimeout(() => {
        setFrame(null)
        setShake('')
      }, at)
    )
    busyUntil.current = Date.now() + at
  }, [onGlitch])

  // Tickling again soon after a giggle tips him into a real laugh.
  const tickle = useCallback(() => {
    const now = Date.now()
    const again = now - lastTickle.current < 3000
    lastTickle.current = now
    play(again ? LAUGH : GIGGLE, again ? 'laugh' : 'giggle')
  }, [play])

  const poke = useCallback(
    (spot: Spot) => {
      if (spot === 'nose') play(BOOP)
      else if (spot === 'hair') play(HAIR)
      else tickle()
    },
    [play, tickle]
  )

  // A tickle is a quick back-and-forth, not a pointer passing through.
  const rub = useCallback(
    (x: number) => {
      const s = stroke.current
      const now = Date.now()
      if (now - s.at > 350) Object.assign(s, { x, dir: 0, turns: 0 })
      s.at = now
      const dx = x - s.x
      if (Math.abs(dx) < 6) return
      const dir = Math.sign(dx)
      if (s.dir && dir !== s.dir) s.turns += 1
      s.dir = dir
      s.x = x
      if (s.turns >= 3 && now > busyUntil.current - 300) {
        s.turns = 0
        tickle()
      }
    },
    [tickle]
  )

  return { frame, shake, poke, rub }
}
