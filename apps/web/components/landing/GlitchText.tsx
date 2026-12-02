'use client'

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ElementType,
  type PointerEvent as ReactPointerEvent,
} from 'react'

type Props = {
  as?: ElementType
  text: string
  className?: string
  multiline?: boolean
}

/**
 * Howl-style RGB slice glitch: hard clip-path ghosts + stepped jitter.
 * Does not stop propagation so Canvas UI Glitch still receives the click.
 */
export default function GlitchText({
  as: Tag = 'span',
  text,
  className,
  multiline = false,
}: Props) {
  const [active, setActive] = useState(false)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const reduceMotionRef = useRef(false)

  useEffect(() => {
    reduceMotionRef.current = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches
  }, [])

  const burst = useCallback(() => {
    if (reduceMotionRef.current) return
    setActive(true)
    if (timerRef.current) clearTimeout(timerRef.current)
    timerRef.current = setTimeout(() => setActive(false), 420)
  }, [])

  useEffect(
    () => () => {
      if (timerRef.current) clearTimeout(timerRef.current)
    },
    []
  )

  const onPointerDown = (_e: ReactPointerEvent) => {
    burst()
  }

  const label = multiline ? text.replace(/\n/g, ' ') : text

  return (
    <Tag
      className={['howl-glitch', active ? 'is-glitching' : '', className]
        .filter(Boolean)
        .join(' ')}
      onPointerDown={onPointerDown}
      aria-label={label}
    >
      <span className="howl-glitch-text" data-text={text}>
        {multiline
          ? text.split('\n').map((line, i, arr) => (
              <span key={i}>
                {line}
                {i < arr.length - 1 ? <br /> : null}
              </span>
            ))
          : text}
      </span>
    </Tag>
  )
}
