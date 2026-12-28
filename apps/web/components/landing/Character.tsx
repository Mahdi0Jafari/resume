'use client'

import { useEffect, useRef, useState } from 'react'
import { useReactions, type Spot } from '@/components/landing/useReactions'

export type Eyes = 'open' | 'closed' | 'wide' | 'think' | 'smile' | 'laugh'
export type Mouth = 'rest' | 'a' | 'e' | 'o' | 'smile' | 'laugh'

const EYES: Eyes[] = ['open', 'closed', 'wide', 'think', 'smile', 'laugh']
const MOUTHS: Mouth[] = ['rest', 'a', 'e', 'o', 'smile', 'laugh']

// Placement inside the 550×700 bust frame (percentages), taken from the rig.
const EYES_BOX = { left: '33.113%', top: '21.261%', width: '33.545%' }
const MOUTH_BOX = { left: '34.558%', top: '30.269%', width: '30.091%' }

// Touchable areas of the same frame.
const SPOTS: { spot: Spot; label: string; box: Record<string, string> }[] = [
  { spot: 'hair', label: 'Touch his hair', box: { left: '29%', top: '5%', width: '42%', height: '16%' } },
  { spot: 'nose', label: 'Boop his nose', box: { left: '43%', top: '30%', width: '12%', height: '7.5%' } },
  { spot: 'chin', label: 'Tickle his chin', box: { left: '37%', top: '40%', width: '24%', height: '9%' } },
  { spot: 'belly', label: 'Tickle his belly', box: { left: '12%', top: '52%', width: '76%', height: '40%' } },
]

const src = (name: string) => `/images/character/${name}.webp`

type Props = { eyes: Eyes; mouth: Mouth; onGlitch: (strong: boolean) => void }

/** Layered paper-cut bust: blinks, leans toward the pointer, and can be tickled. */
export default function Character({ eyes, mouth, onGlitch }: Props) {
  const bustRef = useRef<HTMLDivElement>(null)
  const [blink, setBlink] = useState(false)
  const { frame, shake, asleep, poke, rub } = useReactions(onGlitch)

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
    </div>
  )
}
