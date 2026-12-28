'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import type { Eyes, Mouth } from '@/components/landing/Character'

export type Spot = 'hair' | 'nose' | 'chin' | 'belly'

type Shake = '' | 'giggle' | 'chuckle' | 'laugh'
type Frame = { eyes: Eyes; mouth: Mouth; ms: number }

const GIGGLE: Frame[] = [{ eyes: 'smile', mouth: 'smile', ms: 1100 }]
// One soft "heh": the mouth opens a little, once.
const CHUCKLE: Frame[] = [
  { eyes: 'laugh', mouth: 'smile', ms: 300 },
  { eyes: 'laugh', mouth: 'e', ms: 320 },
  { eyes: 'laugh', mouth: 'smile', ms: 600 },
]
// The big one, then he catches his breath.
const LAUGH: Frame[] = [
  { eyes: 'laugh', mouth: 'laugh', ms: 1800 },
  { eyes: 'closed', mouth: 'o', ms: 500 },
  { eyes: 'smile', mouth: 'smile', ms: 700 },
]

// Tickles add up and wear off: giggle, then chuckle, then the big laugh.
const CHUCKLE_AT = 3
const LAUGH_AT = 6
const CALM_MS = 1500
const BLINK_MS = 110
const BOOP: Frame[] = [
  { eyes: 'wide', mouth: 'o', ms: 500 },
  { eyes: 'smile', mouth: 'smile', ms: 900 },
]
const HAIR: Frame[] = [{ eyes: 'think', mouth: 'rest', ms: 1300 }]

/** How he answers being poked and tickled. */
export function useReactions(onGlitch: (strong: boolean) => void) {
  const [frame, setFrame] = useState<Frame | null>(null)
  const [shake, setShake] = useState<Shake>('')
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])
  const busyUntil = useRef(0)
  const meter = useRef({ level: 0, at: 0 })
  const laughingUntil = useRef(0)
  const stroke = useRef({ x: 0, dir: 0, turns: 0, at: 0 })

  const clear = () => timers.current.forEach(clearTimeout)
  useEffect(() => clear, [])

  const play = useCallback((frames: Frame[], shaking: Shake = '') => {
    clear()
    setShake(shaking)
    // The glitch grows with the fun: a flicker for a chuckle or a boop, the
    // full thing for a real laugh.
    if (frames === LAUGH) onGlitch(true)
    if (frames === CHUCKLE || frames === BOOP) onGlitch(false)
    let at = 0
    timers.current = frames.map((next) => {
      const timer = setTimeout(() => setFrame(next), at)
      at += next.ms
      return timer
    })
    const last = frames[frames.length - 1]
    timers.current.push(
      setTimeout(() => setFrame({ ...last, eyes: 'closed' }), at),
      setTimeout(() => {
        setFrame(null)
        setShake('')
      }, at + BLINK_MS)
    )
    busyUntil.current = Date.now() + at + BLINK_MS
  }, [onGlitch])

  const tickle = useCallback(() => {
    const now = Date.now()
    const m = meter.current
    // Let him finish a big laugh, and don't count a flurry of taps as many.
    if (now < laughingUntil.current || now - m.at < 300) return
    m.level = Math.max(0, m.level - Math.floor((now - m.at) / CALM_MS)) + 1
    m.at = now

    if (m.level >= LAUGH_AT) {
      m.level = 0
      play(LAUGH, 'laugh')
      laughingUntil.current = busyUntil.current
    } else if (m.level >= CHUCKLE_AT) {
      play(CHUCKLE, 'chuckle')
    } else {
      play(GIGGLE, 'giggle')
    }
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
