import type { Metadata, Viewport } from 'next'
import LandingHome from '@/components/landing/LandingHome'
import { getLanding } from '@/lib/landing'

// Served prebuilt; changes made in the panel show up within a minute or so.
export const revalidate = 60

export const metadata: Metadata = {
  title: {
    absolute: 'Mahdi Jafari',
  },
  description: 'Hi, I’m Mahdi. I’m trying something different.',
  alternates: {
    canonical: 'https://mahdijafari.ir',
  },
  openGraph: {
    title: 'Mahdi Jafari',
    description: 'Hi, I’m Mahdi. I’m trying something different.',
    url: 'https://mahdijafari.ir',
    siteName: 'Mahdi Jafari',
    locale: 'en_US',
    type: 'website',
  },
  twitter: {
    card: 'summary',
    title: 'Mahdi Jafari',
    description: 'Hi, I’m Mahdi. I’m trying something different.',
    creator: '@mahdi0jafari',
  },
}

// Mobile browser bar matches the paper background.
export const viewport: Viewport = {
  themeColor: '#f9efe0',
}

export default async function Home() {
  return <LandingHome landing={await getLanding()} />
}
