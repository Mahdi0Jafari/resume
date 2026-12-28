'use client'

import { useCallback, useEffect, useState } from 'react'
import Link, { useLinkStatus } from 'next/link'
import GlitchText from '@/components/landing/GlitchText'
import GlitchAura, { type Hit } from '@/components/landing/GlitchAura'
import Character, { type Eyes, type Mouth } from '@/components/landing/Character'

type Face = { eyes: Eyes; mouth: Mouth }

// `enter` is the face while the line is being said, `rest` is where it settles.
const LINES: { text: string; enter: Face; rest: Face }[] = [
  {
    text: 'Hi, I’m Mahdi.',
    enter: { eyes: 'smile', mouth: 'smile' },
    rest: { eyes: 'open', mouth: 'rest' },
  },
  {
    text: 'I’m trying something different.',
    enter: { eyes: 'open', mouth: 'rest' },
    rest: { eyes: 'open', mouth: 'rest' },
  },
  {
    text: 'Not sure what it is yet.',
    enter: { eyes: 'think', mouth: 'rest' },
    rest: { eyes: 'think', mouth: 'rest' },
  },
  {
    text: 'This page will catch up.',
    enter: { eyes: 'smile', mouth: 'smile' },
    rest: { eyes: 'open', mouth: 'smile' },
  },
]

const THINKING: Face = { eyes: 'think', mouth: 'rest' }
const LINE_MS = 3800
const TALK: Mouth[] = ['a', 'e', 'rest', 'o', 'a', 'rest', 'e']

function useConversation() {
  const [step, setStep] = useState(0)
  const [face, setFace] = useState<Face>(LINES[0].enter)
  const last = step === LINES.length - 1

  // Say the current line: move the mouth briefly, then settle.
  useEffect(() => {
    const { enter, rest } = LINES[step]
    setFace(enter)
    const timers: ReturnType<typeof setTimeout>[] = []
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    if (!still) {
      TALK.forEach((mouth, i) => {
        timers.push(setTimeout(() => setFace({ eyes: enter.eyes, mouth }), 350 + i * 110))
      })
    }
    timers.push(setTimeout(() => setFace(rest), still ? 900 : 1300))
    return () => timers.forEach(clearTimeout)
  }, [step])

  // Plays by itself, once. Tapping skips ahead; with reduced motion it only
  // moves when tapped.
  const [auto, setAuto] = useState(false)
  const [paused, setPaused] = useState(false)
  const [taps, setTaps] = useState(0)
  const playing = auto && !paused && !last

  useEffect(() => {
    setAuto(!window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  }, [])

  useEffect(() => {
    if (!playing) return
    let timer: ReturnType<typeof setTimeout>
    // Don't run the story in a background tab.
    const arm = () => {
      clearTimeout(timer)
      if (!document.hidden) {
        timer = setTimeout(() => setStep((n) => n + 1), LINE_MS)
      }
    }
    arm()
    document.addEventListener('visibilitychange', arm)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', arm)
    }
  }, [playing, step])

  const advance = () => {
    setTaps((n) => n + 1)
    setPaused(false)
    setStep((n) => Math.min(n + 1, LINES.length - 1))
  }

  return {
    step,
    line: LINES[step].text,
    // While paused mid-story he waits, lost in thought.
    face: paused && !last ? THINKING : face,
    last,
    auto,
    paused,
    playing,
    pulse: `${step}:${taps}`,
    advance,
    togglePause: () => setPaused((v) => !v),
  }
}

// Acknowledges the click while the next page is still on its way.
function StudioLabel() {
  const { pending } = useLinkStatus()

  return (
    <>
      {pending ? 'Opening…' : 'Previous version'}
      <span aria-hidden className={pending ? 'animate-pulse' : ''}>
        →
      </span>
    </>
  )
}

export default function LandingHome() {
  const {
    step,
    line,
    face,
    last,
    auto,
    paused,
    playing,
    pulse,
    advance,
    togglePause,
  } = useConversation()

  const [hit, setHit] = useState<Hit>({ id: 0, strong: false })
  const onGlitch = useCallback(
    (strong: boolean) => setHit((h) => ({ id: h.id + 1, strong })),
    []
  )

  // Lock document scroll — this page is a single fixed viewport composition.
  // Class-based lock is more reliable on mobile than inline overflow alone
  // (Android Chrome still rubber-bands / scrolls with overflow:hidden).
  useEffect(() => {
    const html = document.documentElement
    const body = document.body
    html.classList.add('landing-locked')
    body.classList.add('landing-locked')

    return () => {
      html.classList.remove('landing-locked')
      body.classList.remove('landing-locked')
    }
  }, [])

  return (
    <div className="landing-shell fixed select-none">
      <div className="relative flex h-full w-full flex-col items-center justify-center overflow-hidden px-6 py-6">
        <h1 className="sr-only">Mahdi Jafari</h1>

        <div className="landing-fade landing-fade-1 relative z-10 landing-stage flex w-full max-w-xl flex-col items-center rounded-2xl text-center">
          <div className="character-stage">
            <GlitchAura pulse={pulse} ambient={playing} hit={hit} />
            <Character {...face} onGlitch={onGlitch} />
          </div>

          <button
            type="button"
            onClick={advance}
            className={`rounded-2xl px-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1a1d21]/40 ${last ? 'cursor-default' : 'cursor-pointer'}`}
          >
          <span
            aria-live="polite"
            className="mt-6 flex min-h-[2.6em] items-start justify-center font-landing-serif text-[clamp(1.35rem,5.5vw,2rem)] italic leading-tight text-[#1a1d21]"
          >
            <GlitchText key={line} text={line} className="character-line" />
          </span>
          </button>
        </div>

        <div className="relative z-10 mt-3 flex h-8 items-center gap-3">
          {!last && (
            <>
              <span className="flex gap-1.5" aria-hidden>
                {LINES.map((item, i) => (
                  <span
                    key={item.text}
                    className={`h-1.5 w-1.5 rounded-full transition-colors ${i <= step ? 'bg-[#1a1d21]/60' : 'bg-[#1a1d21]/15'}`}
                  />
                ))}
              </span>
              {auto ? (
                <button
                  type="button"
                  onClick={togglePause}
                  className="h-8 cursor-pointer px-2 text-[11px] font-medium uppercase tracking-[0.18em] text-[#5c5347] hover:text-[#1a1d21]"
                >
                  {paused ? 'Play' : 'Pause'}
                </button>
              ) : (
                <span className="text-[11px] font-medium uppercase tracking-[0.18em] text-[#5c5347]">
                  Tap to continue
                </span>
              )}
            </>
          )}
        </div>

        <Link
          href="/studio"
          data-landing-safe
          className="landing-fade landing-fade-4 landing-safe relative z-30 mt-4 inline-flex cursor-pointer items-center gap-2 text-xs text-[#6f6557] transition-colors duration-300 hover:text-[#1a1d21]"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <StudioLabel />
        </Link>
      </div>
    </div>
  )
}
