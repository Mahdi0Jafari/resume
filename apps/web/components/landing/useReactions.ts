'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import type { Eyes, Mouth } from '@/components/landing/Character'

export type Spot = 'hair' | 'nose' | 'chin' | 'belly'

type Shake = '' | 'giggle' | 'chuckle' | 'laugh' | 'dizzy'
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
const DOZE_AFTER_MS = 20000

// Buzz in time with the hops. Android only; iOS has no vibration on the web.
// Pulses much under 50ms are barely felt on many phones.
const CHUCKLE_BUZZ = [70, 80, 70]
const LAUGH_BUZZ = [110, 60, 110, 70, 100, 80, 90, 110, 70, 140, 60]
const DIZZY_BUZZ = [180, 90, 120]
const TWANG_BUZZ = [60, 70, 50]

// Two decent jolts are enough; no need to wave the phone around.
const JOLT = 11 // m/s², gravity excluded
const JOLT_WINDOW_MS = 900

function buzz(pattern: number[]) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  // Chrome refuses (and logs) before the visitor has tapped the page.
  if (navigator.userActivation?.hasBeenActive === false) return
  navigator.vibrate?.(pattern)
}
const BOOP: Frame[] = [
  { eyes: 'wide', mouth: 'o', ms: 500 },
  { eyes: 'smile', mouth: 'smile', ms: 900 },
]
const DIZZY: Frame[] = [
  { eyes: 'wide', mouth: 'o', ms: 600 },
  { eyes: 'think', mouth: 'o', ms: 500 },
  { eyes: 'closed', mouth: 'rest', ms: 400 },
  { eyes: 'smile', mouth: 'smile', ms: 700 },
]
// Let go after a gentle pull, or after a hard one.
const SWAY: Frame[] = [{ eyes: 'smile', mouth: 'smile', ms: 1000 }]
const TWANG: Frame[] = [
  { eyes: 'wide', mouth: 'o', ms: 350 },
  { eyes: 'closed', mouth: 'e', ms: 250 },
  { eyes: 'laugh', mouth: 'smile', ms: 900 },
]
const HARD_PULL = 0.75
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

  const [asleep, setAsleep] = useState(false)
  const asleepRef = useRef(false)

  const clear = () => timers.current.forEach(clearTimeout)
  useEffect(() => clear, [])

  const setSleeping = useCallback((value: boolean) => {
    asleepRef.current = value
    setAsleep(value)
  }, [])

  // Left alone for a while, he dozes off.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>
    const arm = () => {
      clearTimeout(timer)
      timer = setTimeout(() => setSleeping(true), DOZE_AFTER_MS)
    }
    const onUse = (e: Event) => {
      // Touching him is handled by the spot itself, which startles him.
      const onHim = (e.target as Element | null)?.closest?.('.character-spot')
      if (e.type !== 'pointermove' && !onHim) setSleeping(false)
      arm()
    }
    const events = ['pointermove', 'pointerdown', 'keydown']
    events.forEach((name) => window.addEventListener(name, onUse))
    document.addEventListener('visibilitychange', arm)
    arm()
    return () => {
      clearTimeout(timer)
      events.forEach((name) => window.removeEventListener(name, onUse))
      document.removeEventListener('visibilitychange', arm)
    }
  }, [setSleeping])

  const play = useCallback((frames: Frame[], shaking: Shake = '') => {
    clear()
    setShake(shaking)
    // The glitch grows with the fun: a flicker for a chuckle or a boop, the
    // full thing for a real laugh.
    if (frames === CHUCKLE) buzz(CHUCKLE_BUZZ)
    if (frames === LAUGH) buzz(LAUGH_BUZZ)
    if (frames === DIZZY) buzz(DIZZY_BUZZ)
    if (frames === LAUGH || frames === DIZZY) onGlitch(true)
    if (frames === TWANG) buzz(TWANG_BUZZ)
    if (frames === CHUCKLE || frames === BOOP || frames === TWANG) onGlitch(false)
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
      if (asleepRef.current) {
        setSleeping(false)
        play(BOOP)
        return
      }
      if (spot === 'nose') play(BOOP)
      else if (spot === 'hair') play(HAIR)
      else tickle()
    },
    [play, tickle, setSleeping]
  )

  // A tickle is a quick back-and-forth, not a pointer passing through.
  const rub = useCallback(
    (x: number) => {
      const s = stroke.current
      const now = Date.now()
      if (now - s.at > 500) Object.assign(s, { x, dir: 0, turns: 0 })
      s.at = now
      const dx = x - s.x
      if (Math.abs(dx) < 4) return
      const dir = Math.sign(dx)
      if (s.dir && dir !== s.dir) s.turns += 1
      s.dir = dir
      s.x = x
      if (s.turns >= 2 && now > busyUntil.current - 300) {
        s.turns = 0
        if (asleepRef.current) {
          setSleeping(false)
          play(BOOP)
        } else tickle()
      }
    },
    [tickle, play, setSleeping]
  )

  // Held by a finger: the further he's pulled, the less sure he is about it.
  const pulled = useRef('')
  const pull = useCallback(
    (amount: number) => {
      setSleeping(false)
      if (Date.now() < busyUntil.current) return
      const next = Math.abs(amount) > HARD_PULL ? 'far' : 'near'
      if (pulled.current === next) return
      pulled.current = next
      clear()
      setShake('')
      setFrame({ eyes: 'wide', mouth: next === 'far' ? 'o' : 'rest', ms: 0 })
    },
    [setSleeping]
  )

  const release = useCallback(
    (strength: number) => {
      pulled.current = ''
      if (Date.now() < busyUntil.current) return
      play(strength > HARD_PULL ? TWANG : SWAY)
    },
    [play]
  )

  // Waving him about does what shaking the phone does, also on iPhones.
  const wave = useCallback(() => {
    if (Date.now() < busyUntil.current) return
    pulled.current = ''
    play(DIZZY, 'dizzy')
  }, [play])

  // Shaking the phone makes him dizzy. iOS only reports motion after a
  // permission prompt, which we deliberately don't show.
  useEffect(() => {
    let jolts = 0
    let last = 0
    const onMotion = (e: DeviceMotionEvent) => {
      const a = e.acceleration
      if (!a) return
      if (Math.hypot(a.x ?? 0, a.y ?? 0, a.z ?? 0) < JOLT) return
      const now = Date.now()
      // One swing fires many samples; count it once.
      if (now - last < 150) return
      jolts = now - last < JOLT_WINDOW_MS ? jolts + 1 : 1
      last = now
      if (jolts >= 2 && now > busyUntil.current) {
        jolts = 0
        setSleeping(false)
        play(DIZZY, 'dizzy')
      }
    }
    window.addEventListener('devicemotion', onMotion)
    return () => window.removeEventListener('devicemotion', onMotion)
  }, [play, setSleeping])

  return { frame, shake, asleep, poke, rub, pull, release, wave }
}
