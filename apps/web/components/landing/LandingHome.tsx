'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Link, { useLinkStatus } from 'next/link'
import GlitchText from '@/components/landing/GlitchText'
import GlitchAura, { type Hit } from '@/components/landing/GlitchAura'
import Character, { type Eyes, type Mouth } from '@/components/landing/Character'
import NoteSheet from '@/components/notes/NoteSheet'
import KeepLink from '@/components/notes/KeepLink'
import { useNotes } from '@/components/notes/useNotes'
import { MOODS, type Landing, type Line } from '@/lib/landing'

type Face = { eyes: Eyes; mouth: Mouth }

const THINKING: Face = { eyes: 'think', mouth: 'rest' }
const LISTENING: Face = { eyes: 'open', mouth: 'rest' }
const PLEASED: Face = { eyes: 'smile', mouth: 'smile' }
const LINE_MS = 3800
// Opens the note straight away: from an early tap, or shared as a link.
const WRITE = '#write'
const TALK: Mouth[] = ['a', 'e', 'rest', 'o', 'a', 'rest', 'e']

function useConversation(lines: Line[], hold: boolean) {
  const [step, setStep] = useState(0)
  const [face, setFace] = useState<Face>(MOODS[lines[0].mood].enter)
  const last = step === lines.length - 1

  // Say the current line: move the mouth briefly, then settle.
  useEffect(() => {
    const { enter, rest } = MOODS[lines[step].mood]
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
  }, [step, lines])

  // Plays by itself, once. Tapping skips ahead; with reduced motion it only
  // moves when tapped.
  const [auto, setAuto] = useState(false)
  const [paused, setPaused] = useState(false)
  const [taps, setTaps] = useState(0)
  const playing = auto && !paused && !last && !hold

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
    setStep((n) => Math.min(n + 1, lines.length - 1))
  }

  return {
    step,
    line: lines[step].text,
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

const actionClass =
  'min-h-11 cursor-pointer px-2 text-base font-medium text-[#1e2440] underline decoration-1 underline-offset-[6px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1e2440]'

export default function LandingHome({ landing }: { landing: Landing }) {
  const [writing, setWriting] = useState(false)
  const pocket = useRef<HTMLSpanElement>(null)
  const notes = useNotes(() => setWriting(true))
  const hasNotes = notes.thread !== null
  const openNotes = () => setWriting(true)
  const getPocket = useCallback(() => pocket.current, [])
  useEffect(() => {
    if (location.hash !== WRITE) return
    history.replaceState(history.state, '', location.pathname + location.search)
    setWriting(true)
  }, [])
  // The first note replaces the link that opened the paper, so the browser has
  // nowhere to return focus to. Send it to the button that took its place.
  const action = useRef<HTMLButtonElement>(null)
  const wasWriting = useRef(false)
  useEffect(() => {
    if (wasWriting.current && !writing && document.activeElement === document.body) {
      action.current?.focus({ preventScroll: true })
    }
    wasWriting.current = writing
  }, [writing])
  const { markSeen } = notes
  useEffect(() => {
    if (writing) markSeen()
  }, [writing, markSeen])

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
  } = useConversation(landing.lines, writing || hasNotes)

  // Once there are notes between us, they are what he talks about.
  const messages = notes.thread?.messages ?? []
  const answered = messages[messages.length - 1]?.sender === 'owner'
  const saying = !hasNotes
    ? line
    : notes.thread?.unread
      ? 'I wrote back.'
      : answered
        ? 'Good talking to you.'
        : 'Got it.'
  const waiting = hasNotes && !answered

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
    <>
    <div className={`landing-shell fixed select-none${writing ? ' is-writing' : ''}`}>
      <div className="relative flex h-full w-full flex-col items-center justify-center overflow-hidden px-6 py-6">
        <h1 className="sr-only">Mahdi Jafari</h1>

        <div className="landing-fade landing-fade-1 relative z-10 landing-stage flex w-full max-w-xl flex-col items-center rounded-2xl text-center">
          <div className="character-stage">
            <GlitchAura pulse={pulse} ambient={playing} hit={hit} />
            <Character
              {...(writing ? (answered ? PLEASED : LISTENING) : hasNotes ? PLEASED : face)}
              onGlitch={onGlitch}
              note={!hasNotes || writing ? 'none' : notes.thread?.unread ? 'answered' : 'kept'}
              noteRef={pocket}
              onNote={openNotes}
            />
          </div>

          <button
            type="button"
            onClick={hasNotes ? openNotes : advance}
            className={`rounded-2xl px-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1a1d21]/40 ${last && !hasNotes ? 'cursor-default' : 'cursor-pointer'}`}
          >
          <span
            aria-live="polite"
            className="mt-6 flex min-h-[2.6em] flex-col items-center justify-start font-landing-serif text-[clamp(1.35rem,5.5vw,2rem)] italic leading-tight text-[#1a1d21]"
          >
            <GlitchText key={saying} text={saying} className="character-line" />
            {waiting && (
              <span className="mt-2 max-w-[19rem] font-sans text-sm not-italic leading-snug text-[#5c5347]">
                Give me {landing.reply_time}, I’ll answer right here. To read it on another device, keep your private link.
              </span>
            )}
          </span>
          </button>
        </div>

        {!hasNotes && (
          <div className={`relative z-10 flex h-8 items-center gap-3 ${last ? 'invisible' : ''}`}>
            <span className="flex gap-1.5" aria-hidden>
              {landing.lines.map((item, i) => (
                <span
                  key={i}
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
          </div>
        )}

        {/* Here from the first second: writing to him never waits for the story. */}
        <div className="landing-fade landing-fade-3 relative z-10 mt-2 flex h-11 items-center gap-4">
          {hasNotes ? (
            <button ref={action} type="button" className={actionClass} onClick={openNotes}>
              {notes.thread?.unread ? 'Read it' : 'Open our notes'}
            </button>
          ) : (
            // A link, so that a tap before the page has woken up isn't lost.
            <a
              href={WRITE}
              className={`inline-flex items-center ${actionClass}`}
              onClick={(e) => {
                e.preventDefault()
                openNotes()
              }}
            >
              Leave me a note
            </a>
          )}
          {waiting && <KeepLink link={notes.link} className={actionClass} />}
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
    <NoteSheet
      open={writing}
      messages={messages}
      closed={notes.thread?.closed ?? false}
      onClose={() => setWriting(false)}
      onSend={notes.send}
      getPocket={getPocket}
      link={notes.link}
      replyTime={landing.reply_time}
    />
    </>
  )
}
