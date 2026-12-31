'use client'

import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { api, ApiError } from '@/lib/api-client'
import { panelFont } from '@/lib/panelFont'
import Icon from '@/components/admin/Icon'
import Portrait from '@/components/admin/Portrait'
import SignIn from '@/components/admin/SignIn'
import { SECTIONS } from '@/components/admin/sections'
import { AdminContext, CHANGED, useEvery } from '@/components/admin/useAdmin'
import { listen } from '@/lib/live'
import { explain } from '@/components/admin/errors'
import { Waiting } from '@/components/admin/ui'
import type { Overview } from '@/components/admin/types'
import styles from './admin.module.css'

const CHECK_MS = 30_000
const TOAST_MS = 4000

/** Sign-in, menu and messages, around every page of the panel. */
export default function AdminShell({ children }: { children: ReactNode }) {
  const path = usePathname()
  const [signedIn, setSignedIn] = useState<boolean | null>(null)
  const [overview, setOverview] = useState<Overview | null>(null)
  const [error, setError] = useState('')
  const [message, setMessage] = useState<{ text: string } | null>(null)

  const refresh = useCallback(async () => {
    try {
      setOverview(await api<Overview>('/admin/overview'))
      setSignedIn(true)
      setError('')
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) setSignedIn(false)
      else setError(explain(e))
    }
  }, [])

  useEffect(() => {
    refresh()
  }, [refresh])
  useEvery(signedIn ? CHECK_MS : 0, refresh)
  useEffect(() => {
    if (!signedIn) return
    return listen('/admin/live', {}, () => window.dispatchEvent(new Event(CHANGED)))
  }, [signedIn])

  useEffect(() => {
    if (!message) return
    const timer = setTimeout(() => setMessage(null), TOAST_MS)
    return () => clearTimeout(timer)
  }, [message])

  const admin = useMemo(
    () =>
      overview && {
        overview,
        refresh,
        signedOut: () => setSignedIn(false),
        toast: (text: string) => setMessage({ text }),
      },
    [overview, refresh]
  )

  const isCurrent = (href: string) => (href === '/admin' ? path === href : path === href || path.startsWith(`${href}/`))

  return (
    <div lang="fa" dir="rtl" className={`admin-shell ${styles.shell} ${panelFont.variable}`}>
      {signedIn === false ? (
        <SignIn onDone={refresh} />
      ) : !admin ? (
        <Waiting error={error} onRetry={refresh} />
      ) : (
        <AdminContext.Provider value={admin}>
          <a href="#content" className={styles.skip}>برو به محتوا</a>
          <nav className={styles.nav} aria-label="بخش‌های پنل">
            <p className={styles.brand}><Portrait eyes="open" mouth="smile" round />پنل مهدی</p>
            <ul>
              {SECTIONS.map(({ href, label, icon, badge }) => (
                <li key={href}>
                  <Link href={href} aria-current={isCurrent(href) ? 'page' : undefined}>
                    <Icon name={icon} />
                    <span>{label}</span>
                    {badge && admin.overview[badge] > 0 && (
                      <b className={styles.badge}>
                        {admin.overview[badge].toLocaleString('fa')}
                        <span className="sr-only"> منتظر جواب</span>
                      </b>
                    )}
                  </Link>
                </li>
              ))}
            </ul>
            <a className={styles.site} href="/" target="_blank" rel="noopener">
              <Icon name="open" />
              دیدن سایت
            </a>
          </nav>
          <main id="content" tabIndex={-1} className={styles.content}>{children}</main>
        </AdminContext.Provider>
      )}
      <div className={styles.toast} role="status">
        {message && <p><Icon name="done" />{message.text}</p>}
      </div>
    </div>
  )
}
