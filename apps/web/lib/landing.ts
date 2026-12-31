import type { Eyes, Mouth } from '@/components/landing/Character'

type Face = { eyes: Eyes; mouth: Mouth }

// `enter` is the face while the line is being said, `rest` is where it settles.
export const MOODS = {
  hello: { enter: { eyes: 'smile', mouth: 'smile' }, rest: { eyes: 'open', mouth: 'rest' } },
  smile: { enter: { eyes: 'smile', mouth: 'smile' }, rest: { eyes: 'open', mouth: 'smile' } },
  calm: { enter: { eyes: 'open', mouth: 'rest' }, rest: { eyes: 'open', mouth: 'rest' } },
  think: { enter: { eyes: 'think', mouth: 'rest' }, rest: { eyes: 'think', mouth: 'rest' } },
  surprised: { enter: { eyes: 'wide', mouth: 'o' }, rest: { eyes: 'open', mouth: 'rest' } },
  laugh: { enter: { eyes: 'laugh', mouth: 'laugh' }, rest: { eyes: 'smile', mouth: 'smile' } },
} satisfies Record<string, { enter: Face; rest: Face }>

export type Mood = keyof typeof MOODS
export type Line = { text: string; mood: Mood }
/** `reply_time` finishes the sentence "Give me …". */
export type Landing = { lines: Line[]; reply_time: string }

/** What the page says until something else is saved in the panel. */
export const DEFAULT_LANDING: Landing = {
  lines: [
    { text: 'Hi, I’m Mahdi.', mood: 'hello' },
    { text: 'I’m trying something different.', mood: 'calm' },
    { text: 'Not sure what it is yet.', mood: 'think' },
    { text: 'This page will catch up.', mood: 'smile' },
  ],
  reply_time: 'a day or two',
}

/** Server side only. */
export async function getLanding(): Promise<Landing> {
  const base = process.env.INTERNAL_API_URL || process.env.NEXT_PUBLIC_API_URL || process.env.DEV_API_URL || 'http://127.0.0.1:8000'
  try {
    const res = await fetch(`${base}/api/v1/site/landing`, {
      next: { revalidate: 60 },
      signal: AbortSignal.timeout(4000),
    })
    if (!res.ok) throw new Error(`Status ${res.status}`)
    return (await res.json()) ?? DEFAULT_LANDING
  } catch (error) {
    // While refreshing the live page, failing keeps the last good copy.
    // At build time (no API) and in dev, use the built-in lines instead.
    if (process.env.NODE_ENV === 'production' && process.env.NEXT_PHASE !== 'phase-production-build') throw error
    return DEFAULT_LANDING
  }
}
