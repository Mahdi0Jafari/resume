import type { Metadata } from 'next'
import LandingHome from '@/components/landing/LandingHome'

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
  return <LandingHome />
}
