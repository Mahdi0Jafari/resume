'use client'

import { useEffect, useState } from 'react'

type Props = { link: string; className?: string }

/**
 * Lets a visitor take their private link along: the share sheet on phones,
 * where it can go to their own chat or notes app, the clipboard elsewhere.
 */
export default function KeepLink({ link, className }: Props) {
  const [state, setState] = useState<'idle' | 'copied' | 'manual'>('idle')
  const [canShare, setCanShare] = useState(false)

  useEffect(() => {
    setCanShare(!!navigator.share && window.matchMedia('(pointer: coarse)').matches)
  }, [])

  useEffect(() => {
    if (state !== 'copied') return
    const timer = setTimeout(() => setState('idle'), 2500)
    return () => clearTimeout(timer)
  }, [state])

  const keep = async () => {
    if (canShare) {
      try {
        await navigator.share({ url: link })
        return
      } catch (error) {
        // They closed the share sheet.
        if (error instanceof DOMException && error.name === 'AbortError') return
      }
    }
    try {
      await navigator.clipboard.writeText(link)
      setState('copied')
    } catch {
      setState('manual')
    }
  }

  // Some in-app browsers allow neither: show it, ready to be copied by hand.
  if (state === 'manual') {
    return (
      <input
        readOnly
        autoFocus
        value={link}
        aria-label="Your private link"
        onFocus={(e) => e.target.select()}
        className="h-11 w-44 select-text rounded border border-[#8d8271] bg-[#fffcf4] px-2 text-base text-[#1a1d21] focus:border-[#1e2440] focus:ring-1 focus:ring-[#1e2440]"
      />
    )
  }

  return (
    <button type="button" className={className} aria-live="polite" onClick={keep}>
      {state === 'copied' ? 'Link copied' : canShare ? 'Save private link' : 'Copy private link'}
    </button>
  )
}
