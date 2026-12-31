import styles from '../admin.module.css'

const PAPER = ['#f3b79d', '#f1cf85', '#b5cfa0', '#a5c9d3', '#c8b6dc', '#e9b3bf', '#d9c3a3']
const EYES = [
  <g key="dots"><circle cx="14.5" cy="17.5" r="1.9" /><circle cx="25.5" cy="17.5" r="1.9" /></g>,
  <path key="happy" d="M11.8 18.6q2.7-3.4 5.4 0M22.8 18.6q2.7-3.4 5.4 0" />,
  <path key="calm" d="M12 17.8h5M23 17.8h5" />,
]
const MOUTHS = [
  <path key="smile" d="M14.8 24.4q5.2 4.6 10.4 0" />,
  <path key="half" d="M16.5 26q4 .4 7.2-2" />,
  <circle key="o" cx="20" cy="26" r="2" />,
  <path key="flat" d="M16.5 25.8h7" />,
]

/**
 * A paper face for someone without a name. The same number always gets the
 * same face, so people can be told apart at a glance.
 */
export default function Face({ id }: { id: number }) {
  return (
    <svg className={styles.face} viewBox="0 0 40 40" aria-hidden>
      <circle cx="20" cy="20" r="20" fill={PAPER[id % PAPER.length]} />
      <g className={styles.faceInk}>
        {EYES[id % EYES.length]}
        {MOUTHS[id % MOUTHS.length]}
      </g>
    </svg>
  )
}

export const nameOf = (id: number) => `ناشناس ${id.toLocaleString('fa')}`
