import type { Metadata } from 'next'
import LandingHome from '@/components/landing/LandingHome'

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

export default function Home() {
  return <LandingHome />
}
