import Link from 'next/link'
import Icon from '@/components/admin/Icon'
import Face, { nameOf } from '@/components/admin/notes/Face'
import { ago } from '@/components/admin/ago'
import type { ThreadSummary } from '@/components/admin/types'
import styles from '../admin.module.css'

export function Seen({ seen }: { seen: boolean }) {
  return (
    <span className={styles.seen}>
      <Icon name={seen ? 'seen' : 'sent'} />
      {seen ? 'دیده' : 'هنوز ندیده'}
    </span>
  )
}

export default function ThreadRow({ thread: t, current }: { thread: ThreadSummary; current?: boolean }) {
  return (
    <Link
      href={`/admin/notes/${t.id}`}
      className={`${styles.row} ${t.waiting ? styles.waiting : ''}`}
      aria-current={current ? 'true' : undefined}
    >
      <Face id={t.id} />
      <span className={styles.rowHead}>
        <b>{nameOf(t.id)}</b>
        {t.archived && <span className={styles.tag}>آرشیو</span>}
        {t.blocked && <span className={styles.tag}>بسته</span>}
        <time dateTime={t.last.created_at}>{ago(t.last.created_at)}</time>
      </span>
      <span className={styles.rowText}>
        {t.last.sender === 'owner' && <span className={styles.you}>تو:</span>}
        <span dir="auto">{t.last.body}</span>
        {t.waiting && <i className={styles.dot} aria-hidden />}
      </span>
    </Link>
  )
}
