import Link from 'next/link'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: {
    absolute: 'Mahdi Jafari',
  },
  description: 'Personal site — currently being completed.',
  alternates: {
    canonical: 'https://mahdijafari.ir',
  },
  openGraph: {
    title: 'Mahdi Jafari',
    description: 'Personal site — currently being completed.',
    url: 'https://mahdijafari.ir',
    siteName: 'Mahdi Jafari',
    locale: 'en_US',
    type: 'website',
  },
  twitter: {
    card: 'summary',
    title: 'Mahdi Jafari',
    description: 'Personal site — currently being completed.',
    creator: '@mahdi0jafari',
  },
}

export default function Home() {
  return (
    <main className="landing-shell relative flex w-full min-h-[100dvh] flex-col items-center justify-center overflow-x-hidden px-6 py-16 sm:px-10">
      <div className="landing-glow" aria-hidden />

      <div className="relative z-10 flex w-full max-w-xl flex-col items-center px-1 text-center">
        <p className="landing-fade landing-fade-1 text-[11px] font-medium uppercase tracking-[0.18em] text-[#7a838c] sm:tracking-[0.28em]">
          Personal site
        </p>

        <h1 className="landing-fade landing-fade-2 mt-7 max-w-full font-landing-serif text-[clamp(2rem,9vw,4.25rem)] font-normal italic leading-[1.05] tracking-[-0.02em] text-[#1a1d21]">
          Mahdi Jafari
        </h1>

        <p className="landing-fade landing-fade-3 mt-8 max-w-sm text-[15px] leading-relaxed text-[#5a636c] sm:text-base">
          This page is being completed.
          <br />
          A quieter home is on the way.
        </p>

        <div className="landing-fade landing-fade-4 mt-14">
          <Link
            href="/studio"
            className="inline-flex items-center gap-2 border-b border-[#1a1d21]/25 pb-0.5 text-sm text-[#1a1d21] transition-colors duration-300 hover:border-[#1a1d21] hover:text-[#000]"
          >
            Previous version
            <span aria-hidden className="translate-y-px">
              →
            </span>
          </Link>
        </div>
      </div>
    </main>
  )
}
