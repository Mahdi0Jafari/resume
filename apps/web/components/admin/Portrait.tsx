import { EYES_BOX, MOUTH_BOX, type Eyes, type Mouth } from '@/components/landing/Character'
import styles from './admin.module.css'

/** The landing page's character, standing still. */
export default function Portrait({ eyes, mouth, round }: { eyes: Eyes; mouth: Mouth; round?: boolean }) {
  const src = (name: string) => `/images/character/${name}.webp?v=1`
  return (
    <span className={`${styles.portrait} ${round ? styles.round : ''}`} aria-hidden>
      <span>
        {/* eslint-disable @next/next/no-img-element -- stacked sprite layers, already sized WebP */}
        <img src={src('body')} alt="" />
        <img src={src('head')} alt="" />
        <img style={EYES_BOX} src={src(`eyes-${eyes}`)} alt="" />
        <img style={MOUTH_BOX} src={src(`mouth-${mouth}`)} alt="" />
        {/* eslint-enable @next/next/no-img-element */}
      </span>
    </span>
  )
}
