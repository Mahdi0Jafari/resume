import Portrait from '@/components/admin/Portrait'
import styles from '@/components/admin/admin.module.css'

/** Beside the list on wide screens; phones show only the list. */
export default function Page() {
  return (
    <div className={styles.pick}>
      <Portrait eyes="think" mouth="rest" round />
      <p>یکی رو باز کن تا بخونیش.</p>
    </div>
  )
}
