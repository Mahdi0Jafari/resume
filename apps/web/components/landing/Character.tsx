'use client'

import { useEffect, useRef, useState, type RefObject } from 'react'
import { usePull } from '@/components/landing/usePull'
import { useReactions, type Spot } from '@/components/landing/useReactions'

export type Eyes = 'open' | 'closed' | 'wide' | 'think' | 'smile' | 'laugh'
export type Mouth = 'rest' | 'a' | 'e' | 'o' | 'smile' | 'laugh'

const EYES: Eyes[] = ['open', 'closed', 'wide', 'think', 'smile', 'laugh']
const MOUTHS: Mouth[] = ['rest', 'a', 'e', 'o', 'smile', 'laugh']

// Placement inside the 550×700 bust frame (percentages), taken from the rig.
export const EYES_BOX = { left: '33.113%', top: '21.261%', width: '33.545%' }
export const MOUTH_BOX = { left: '34.558%', top: '30.269%', width: '30.091%' }

// Touchable areas of the same frame.
const SPOTS: { spot: Spot; label: string; box: Record<string, string> }[] = [
  { spot: 'hair', label: 'Touch his hair', box: { left: '29%', top: '5%', width: '42%', height: '16%' } },
  { spot: 'nose', label: 'Boop his nose', box: { left: '43%', top: '30%', width: '12%', height: '7.5%' } },
  { spot: 'chin', label: 'Tickle his chin', box: { left: '37%', top: '40%', width: '24%', height: '9%' } },
  { spot: 'belly', label: 'Tickle his belly', box: { left: '12%', top: '52%', width: '76%', height: '40%' } },
]

// Cached for a year: raise the number when the art changes.
const src = (name: string) => `/images/character/${name}.webp?v=1`

type Props = {
  eyes: Eyes
  mouth: Mouth
  onGlitch: (strong: boolean) => void
  /** The visitor's note in his breast pocket; `answered` lifts it out a little. */
  note: 'none' | 'kept' | 'answered'
  noteRef: RefObject<HTMLSpanElement | null>
  onNote: () => void
}

/** Layered paper-cut bust: blinks, leans toward the pointer, and can be tickled and pulled about. */
export default function Character({ eyes, mouth, onGlitch, note, noteRef, onNote }: Props) {
  const bustRef = useRef<HTMLDivElement>(null)
  const [blink, setBlink] = useState(false)
  const pullRef = useRef<HTMLDivElement>(null)
  const { frame, shake, asleep, poke, rub, pull, release, wave } = useReactions(onGlitch)
  usePull(pullRef, { onPull: pull, onRelease: release, onWave: wave })

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    let timer: ReturnType<typeof setTimeout>
    const schedule = () => {
      timer = setTimeout(() => {
        setBlink(true)
        timer = setTimeout(() => {
          setBlink(false)
          schedule()
        }, 130)
      }, 2500 + Math.random() * 3500)
    }
    schedule()

    const onMove = (e: PointerEvent) => {
      const bust = bustRef.current
      if (!bust) return
      const x = (e.clientX / window.innerWidth) * 2 - 1
      const y = (e.clientY / window.innerHeight) * 2 - 1
      bust.style.transform = `translate(${x * 0.8}%, ${y * 0.4}%) rotate(${x * 1.2}deg)`
    }
    window.addEventListener('pointermove', onMove)

    return () => {
      clearTimeout(timer)
      window.removeEventListener('pointermove', onMove)
    }
  }, [])

  const dozing = asleep && !frame
  const face =
    frame ??
    (dozing ? { eyes: 'closed' as const, mouth: 'rest' as const } : { eyes, mouth })
  const shownEyes =
    blink && (face.eyes === 'open' || face.eyes === 'think') ? 'closed' : face.eyes

  return (
    <div ref={pullRef} className="character-pull">
    <div
      className={`character-body${shake ? ` is-${shake}` : ''}${dozing ? ' is-asleep' : ''}`}
    >
    <div ref={bustRef} className="character" aria-hidden>
      {/* eslint-disable @next/next/no-img-element -- stacked sprite layers, already sized WebP */}
      <img className="character-full" src={src('body')} alt="" draggable={false} />
      <div className="character-head">
        <img className="character-full" src={src('head')} alt="" draggable={false} />
        {EYES.map((name) => (
          <img
            key={name}
            className="character-part"
            style={{ ...EYES_BOX, opacity: name === shownEyes ? 1 : 0 }}
            src={src(`eyes-${name}`)}
            alt=""
            draggable={false}
          />
        ))}
        {MOUTHS.map((name) => (
          <img
            key={name}
            className="character-part"
            style={{ ...MOUTH_BOX, opacity: name === face.mouth ? 1 : 0 }}
            src={src(`mouth-${name}`)}
            alt=""
            draggable={false}
          />
        ))}
      </div>
      {/* eslint-enable @next/next/no-img-element */}
      <span className={`pocket-note is-${note}`}>
        <span ref={noteRef} className="pocket-paper">
          <span className="pocket-shade" />
        </span>
      </span>
    </div>
      {SPOTS.map(({ spot, label, box }) => (
        <button
          key={spot}
          type="button"
          aria-label={label}
          className="character-spot"
          style={box}
          onClick={() => poke(spot)}
          onPointerMove={
            spot === 'chin' || spot === 'belly' ? (e) => rub(e.clientX) : undefined
          }
        />
      ))}
      {note !== 'none' && (
        <button
          type="button"
          aria-label={note === 'answered' ? 'Read my answer' : 'Open our notes'}
          className="character-spot pocket-spot"
          onClick={onNote}
        />
      )}
    </div>
    </div>
  )
}
