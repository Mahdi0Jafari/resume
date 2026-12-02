'use client'

import { useEffect } from 'react'
import Link from 'next/link'
import { Glitch } from '@/components/canvasui/Glitch'
import GlitchText from '@/components/landing/GlitchText'

export default function LandingHome() {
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
    <Glitch
      fixed
      className="landing-shell select-none"
      trigger={['click', 'hover']}
      radius={190}
      preset="datamosh"
      intensity={1}
      duration={0.55}
      rate={14}
      legibility={0.72}
      slices={28}
      shift={28}
      rgbShift={4}
      noise={0.22}
      scanlines={0.18}
      bars={0.12}
      corrupt={0.2}
      smear={0.18}
      mosh={0.28}
      blocks={0.16}
      blockSize={10}
    >
      <div className="relative flex h-full w-full flex-col items-center justify-center overflow-hidden px-6 py-10 sm:px-10 sm:py-16">
        <div className="landing-glow" aria-hidden />

        <div className="relative z-10 flex w-full max-w-xl flex-col items-center px-1 text-center">
          <GlitchText
            as="p"
            text="Personal site"
            className="landing-fade landing-fade-1 cursor-crosshair text-[11px] font-medium uppercase tracking-[0.18em] text-[#7a838c] sm:tracking-[0.28em]"
          />

          <GlitchText
            as="h1"
            text="Mahdi Jafari"
            className="landing-fade landing-fade-2 mt-7 max-w-full cursor-crosshair font-landing-serif text-[clamp(2rem,9vw,4.25rem)] font-normal italic leading-[1.05] tracking-[-0.02em] text-[#1a1d21]"
          />

          <div className="landing-fade landing-fade-3 mt-8 flex max-w-sm flex-col items-center gap-1 text-[15px] leading-relaxed text-[#5a636c] sm:text-base">
            <GlitchText
              as="p"
              text="This page is being completed."
              className="cursor-crosshair"
            />
            <GlitchText
              as="p"
              text="A quieter home is on the way."
              className="cursor-crosshair"
            />
          </div>

          <div className="landing-fade landing-fade-4 mt-14">
            <Link
              href="/studio"
              data-landing-safe
              className="landing-safe relative z-30 inline-flex cursor-pointer items-center gap-2 border-b border-[#1c1b19]/25 pb-0.5 text-sm text-[#1a1d21] transition-colors duration-300 hover:border-[#1a1d21] hover:text-[#000]"
              onPointerDown={(e) => e.stopPropagation()}
            >
              Previous version
              <span aria-hidden className="translate-y-px">
                →
              </span>
            </Link>
          </div>
        </div>
      </div>
    </Glitch>
  )
}
