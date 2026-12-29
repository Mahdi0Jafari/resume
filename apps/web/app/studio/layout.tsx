import type { Viewport } from 'next'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Studio',
  description:
    'Previous portfolio — production ecosystem, projects, and engineering archive.',
  robots: {
    index: false,
    follow: true,
  },
  alternates: {
    canonical: 'https://mahdijafari.ir/studio',
  },
}

export const viewport: Viewport = {
  themeColor: '#050505',
}

export default function StudioLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className="studio-shell selection:bg-brand-accent selection:text-brand-background min-h-screen w-full">
      <div className="mx-auto max-w-[1400px] px-4 py-6 md:px-12 md:py-12">
        {children}
      </div>
    </div>
  )
}
