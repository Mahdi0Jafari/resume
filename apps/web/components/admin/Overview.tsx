'use client'

import Link from 'next/link'
import Icon, { type IconName } from '@/components/admin/Icon'
import Portrait from '@/components/admin/Portrait'
import ThreadRow from '@/components/admin/notes/ThreadRow'
import { ago } from '@/components/admin/ago'
import { useAdmin } from '@/components/admin/useAdmin'
import { Card, Page } from '@/components/admin/ui'
import type { Telegram } from '@/components/admin/types'
import styles from './admin.module.css'

const STALE_MS = 30 * 24 * 3600 * 1000
const fa = (n: number) => n.toLocaleString('fa')

function telegramState(t: Telegram): [string, boolean] {
  if (!t.configured) return ['وصل نیست، پس از یادداشت جدید باخبر نمی‌شی', false]
  if (t.needs_token) return ['توکن ربات رو دوباره لازم داره', false]
  if (!t.connected) return ['ربات هست، ولی به تلگرام خودت وصل نشده', false]
  if (!t.enabled) return ['وصله، ولی خبرها خاموشن', false]
  return ['وصله و خبرت می‌کنه', true]
}

function Status({ href, icon, label, text, good }: { href: string; icon: IconName; label: string; text: string; good: boolean }) {
  return (
    <li>
      <Link href={href} className={styles.status}>
        <Icon name={icon} />
        <span>
          <b>{label}</b>
          <small>{text}</small>
        </span>
        <i className={good ? styles.good : styles.attention}>
          <Icon name={good ? 'done' : 'warning'} />
          <span className="sr-only">{good ? 'روبه‌راهه' : 'یه نگاه لازم داره'}</span>
        </i>
      </Link>
    </li>
  )
}

export default function Overview() {
  const { overview: o } = useAdmin()
  const [telegram, telegramGood] = telegramState(o.telegram)
  const synced = o.projects_synced_at
  const fresh = !!synced && Date.now() - new Date(synced).getTime() < STALE_MS

  return (
    <Page title="نمای کلی">
      <section className={styles.hero}>
        <div>
          <h2>{o.waiting ? `${fa(o.waiting)} نفر منتظر جوابتن` : o.total ? 'به همه جواب داده‌ای' : 'هنوز کسی چیزی ننوشته'}</h2>
          <p>
            {o.total
              ? `${fa(o.this_week)} یادداشت توی هفت روز گذشته، ${fa(o.total)} گفتگو در کل`
              : 'یادداشت‌های جدید همین‌جا میان.'}
          </p>
          {o.next.length > 0 && (
            <Link className={`${styles.button} ${styles.primary}`} href={`/admin/notes/${o.next[0].id}`}>جواب بده</Link>
          )}
        </div>
        <Portrait eyes={o.waiting ? 'open' : 'smile'} mouth="smile" />
      </section>
      <div className={o.next.length ? styles.columns : undefined}>
        {o.next.length > 0 && (
          <Card title="منتظر جواب" action={<Link className={styles.more} href="/admin/notes">همه<Icon name="chevron" /></Link>}>
            <ul className={styles.rowList}>
              {o.next.map((t) => <li key={t.id}><ThreadRow thread={t} /></li>)}
            </ul>
          </Card>
        )}
        <Card title="وضعیت سایت">
          <ul>
            <Status href="/admin/settings" icon="bell" label="خبر تلگرام" text={telegram} good={telegramGood} />
            <Status
              href="/admin/studio"
              icon="studio"
              label="پروژه‌های استودیو"
              text={synced ? `${fa(o.projects)} پروژه، آخرین به‌روزرسانی ${ago(synced)}` : 'هنوز از گیت‌هاب گرفته نشدن'}
              good={fresh}
            />
          </ul>
        </Card>
      </div>
    </Page>
  )
}
