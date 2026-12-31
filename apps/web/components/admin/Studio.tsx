'use client'

import { useEffect, useRef, useState } from 'react'
import { api } from '@/lib/api-client'
import Icon from '@/components/admin/Icon'
import { ago } from '@/components/admin/ago'
import { useAction, useAdmin, useEvery, useLoad } from '@/components/admin/useAdmin'
import { Button, Card, Empty, ErrorText, Page, useUnsaved, Waiting } from '@/components/admin/ui'
import type { Studio as Data } from '@/components/admin/types'
import styles from './admin.module.css'

const PATH = '/admin/studio'
// The studio page shows the first three.
const ON_PAGE = 3

export default function Studio() {
  const { data, error, reload, setData } = useLoad<Data>(PATH)

  return (
    <Page title="استودیو">
      {!data ? (
        <Waiting error={error} onRetry={reload} />
      ) : (
        <div className={styles.columns}>
          <Projects data={data} reload={reload} />
          <Assistant bio={data.bio} onSaved={(bio) => setData({ ...data, bio })} />
        </div>
      )}
    </Page>
  )
}

function Projects({ data, reload }: { data: Data; reload: () => Promise<void> }) {
  const { toast, refresh } = useAdmin()
  const { run, error } = useAction()
  useEvery(data.syncing ? 2000 : 0, reload)

  const wasSyncing = useRef(data.syncing)
  useEffect(() => {
    if (wasSyncing.current && !data.syncing) {
      refresh()
      if (!data.failed) toast('پروژه‌ها به‌روز شدن.')
    }
    wasSyncing.current = data.syncing
  }, [data.syncing, data.failed, refresh, toast])

  return (
    <Card
      title="پروژه‌های گیت‌هاب"
      note={data.synced_at ? `آخرین به‌روزرسانی ${ago(data.synced_at)}. سه‌تای اول توی صفحه دیده می‌شن.` : undefined}
      action={
        <Button
          icon="sync"
          disabled={data.syncing}
          className={data.syncing ? styles.spinning : undefined}
          onClick={() =>
            run(async () => {
              await api(`${PATH}/sync`, { method: 'POST' })
              await reload()
            })
          }
        >
          {data.syncing ? 'داره می‌گیره…' : 'به‌روز کن'}
        </Button>
      }
    >
      <ErrorText>{error || (data.failed ? 'به‌روزرسانی انجام نشد. چند دقیقه‌ی دیگه دوباره بزن.' : '')}</ErrorText>
      {data.projects.length ? (
        <ul className={styles.projects}>
          {data.projects.map((p, i) => (
            <li key={p.name}>
              <span dir="ltr">
                {p.url ? <a href={p.url} target="_blank" rel="noopener noreferrer">{p.name}</a> : <b>{p.name}</b>}
                {p.description && <small>{p.description}</small>}
              </span>
              {i < ON_PAGE && <span className={styles.tag}>توی صفحه</span>}
              <span className={styles.stars}>
                <Icon name="star" />
                {p.stars.toLocaleString('fa')}
                <span className="sr-only"> ستاره</span>
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <Empty icon="studio">هنوز چیزی از گیت‌هاب گرفته نشده.</Empty>
      )}
    </Card>
  )
}

function Assistant({ bio, onSaved }: { bio: string; onSaved: (bio: string) => void }) {
  const { toast } = useAdmin()
  const { run, busy, error, setError } = useAction()
  const [text, setText] = useState(bio)
  const dirty = text.trim() !== bio.trim()
  useUnsaved(dirty)

  return (
    <Card title="دستیار هوشمند" note="چیزی که درباره‌ات می‌دونه و جواب‌هاش رو از روی اون می‌ده.">
      <form
        className={styles.stack}
        onSubmit={(e) => {
          e.preventDefault()
          if (!text.trim()) return setError('معرفی نمی‌تونه خالی باشه.')
          run(async () => {
            await api(`${PATH}/bio`, { method: 'PUT', json: { bio: text } })
            onSaved(text.trim())
            toast('ذخیره شد.')
          })
        }}
      >
        <textarea
          aria-label="معرفی تو برای دستیار"
          dir="auto"
          rows={9}
          maxLength={4000}
          value={text}
          onChange={(e) => {
            setText(e.target.value)
            setError('')
          }}
        />
        <ErrorText>{error}</ErrorText>
        <div className={styles.saveBar}>
          <Button type="submit" kind="primary" disabled={!dirty}>{busy ? 'یه لحظه…' : dirty ? 'ذخیره کن' : 'ذخیره شده'}</Button>
        </div>
      </form>
    </Card>
  )
}
