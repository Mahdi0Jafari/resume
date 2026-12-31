'use client'

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { useParams } from 'next/navigation'
import { api } from '@/lib/api-client'
import Icon from '@/components/admin/Icon'
import ThreadRow from '@/components/admin/notes/ThreadRow'
import { useAction, useAdmin, useLoad } from '@/components/admin/useAdmin'
import { Button, Empty, ErrorText, Waiting } from '@/components/admin/ui'
import type { ThreadPage } from '@/components/admin/types'
import styles from '../admin.module.css'

const VIEWS = [
  { id: 'waiting', label: 'منتظر جواب', empty: 'کسی منتظر جوابت نیست.' },
  { id: 'answered', label: 'جواب‌داده', empty: 'هنوز به کسی جواب نداده‌ای.' },
  { id: 'archived', label: 'آرشیو', empty: 'آرشیو خالیه.' },
] as const

const ListContext = createContext<() => void>(() => {})
/** For an open thread to tell the list that something moved. */
export const useListChanged = () => useContext(ListContext)

export default function NotesLayout({ children }: { children: ReactNode }) {
  const { id } = useParams<{ id?: string }>()
  const { overview, refresh } = useAdmin()
  const [view, setView] = useState<(typeof VIEWS)[number]['id']>('waiting')
  const [text, setText] = useState('')
  const [q, setQ] = useState('')

  useEffect(() => {
    const timer = setTimeout(() => setQ(text.trim()), 300)
    return () => clearTimeout(timer)
  }, [text])

  const path = q ? `/admin/threads?q=${encodeURIComponent(q)}` : `/admin/threads?view=${view}`
  const { data: page, error, reload, setData } = useLoad<ThreadPage>(path, 30_000)
  const older = useAction()

  const changed = () => {
    reload()
    refresh()
  }

  return (
    <div className={`${styles.split} ${id ? styles.splitOpen : ''}`}>
      <section className={styles.list} aria-label="فهرست یادداشت‌ها">
        <header className={styles.listHead}>
          <h1>یادداشت‌ها</h1>
          <label className={styles.search}>
            <Icon name="search" />
            <span className="sr-only">جستجو توی همه‌ی یادداشت‌ها</span>
            <input type="search" value={text} maxLength={100} placeholder="جستجو" onChange={(e) => setText(e.target.value)} />
          </label>
          {!q && (
            <div className={styles.tabs} role="group" aria-label="کدوم یادداشت‌ها">
              {VIEWS.map((v) => (
                <button key={v.id} type="button" aria-pressed={view === v.id} onClick={() => setView(v.id)}>
                  {v.label}
                  {v.id === 'waiting' && overview.waiting > 0 && <b>{overview.waiting.toLocaleString('fa')}</b>}
                </button>
              ))}
            </div>
          )}
        </header>
        <div className={styles.rows}>
          {!page ? (
            <Waiting error={error} onRetry={reload} />
          ) : !page.threads.length ? (
            <Empty icon={q ? 'search' : view === 'waiting' ? 'done' : view === 'archived' ? 'archive' : 'notes'}>
              {q ? `چیزی با «${q}» پیدا نشد.` : VIEWS.find((v) => v.id === view)?.empty}
            </Empty>
          ) : (
            <ul>
              {page.threads.map((t) => (
                <li key={t.id}><ThreadRow thread={t} current={String(t.id) === id} /></li>
              ))}
            </ul>
          )}
          {page?.next_before && (
            <Button
              onClick={() =>
                older.run(async () => {
                  const next = await api<ThreadPage>(`${path}&before=${page.next_before}`)
                  setData({ threads: [...page.threads, ...next.threads], next_before: next.next_before })
                })
              }
            >
              قدیمی‌ترها
            </Button>
          )}
          <ErrorText>{older.error}</ErrorText>
        </div>
      </section>
      <section className={styles.detail} aria-label="یادداشت باز">
        <ListContext.Provider value={changed}>{children}</ListContext.Provider>
      </section>
    </div>
  )
}
