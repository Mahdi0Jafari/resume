'use client'

import { useEffect, useRef, useState } from 'react'

export type Eyes = 'open' | 'closed' | 'think' | 'smile'
export type Mouth = 'rest' | 'a' | 'e' | 'o' | 'smile'

const EYES: Eyes[] = ['open', 'closed', 'think', 'smile']
const MOUTHS: Mouth[] = ['rest', 'a', 'e', 'o', 'smile']

// Placement inside the 550×700 bust frame (percentages), taken from the rig.
const EYES_BOX = { left: '33.113%', top: '21.261%', width: '33.545%' }
const MOUTH_BOX = { left: '34.558%', top: '30.269%', width: '30.091%' }

const src = (name: string) => `/images/character/${name}.webp`

type Props = { eyes: Eyes; mouth: Mouth }

/** Layered paper-cut bust: blinks on its own and leans toward the pointer. */
export default function Character({ eyes, mouth }: Props) {
  const bustRef = useRef<HTMLDivElement>(null)
  const [blink, setBlink] = useState(false)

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

  const shownEyes = blink && (eyes === 'open' || eyes === 'think') ? 'closed' : eyes

  return (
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
            style={{ ...MOUTH_BOX, opacity: name === mouth ? 1 : 0 }}
            src={src(`mouth-${name}`)}
            alt=""
            draggable={false}
          />
        ))}
      </div>
      {/* eslint-enable @next/next/no-img-element */}
    </div>
  )
}
