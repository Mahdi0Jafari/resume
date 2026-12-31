'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { api } from '@/lib/api-client'
import Icon from '@/components/admin/Icon'
import Face, { nameOf } from '@/components/admin/notes/Face'
import { useListChanged } from '@/components/admin/notes/NotesLayout'
import { Seen } from '@/components/admin/notes/ThreadRow'
import { useAction, useAdmin, useLoad } from '@/components/admin/useAdmin'
import { Button, Confirm, ErrorText, Waiting } from '@/components/admin/ui'
import type { Message } from '@/lib/api-client'
import type { Thread as Data } from '@/components/admin/types'
import styles from '../admin.module.css'

// Half-written answers, kept while moving between notes.
const drafts = new Map<number, string>()

const clock = new Intl.DateTimeFormat('fa', { hour: '2-digit', minute: '2-digit' })
const thisYear = new Intl.DateTimeFormat('fa', { weekday: 'long', day: 'numeric', month: 'long' })
const anyYear = new Intl.DateTimeFormat('fa', { day: 'numeric', month: 'long', year: 'numeric' })

const BREAK_MS = 5 * 60_000
const DAY_MS = 24 * 3600_000

function dayName(date: Date) {
  if (date.toDateString() === new Date().toDateString()) return 'امروز'
  if (date.toDateString() === new Date(Date.now() - DAY_MS).toDateString()) return 'دیروز'
  return (Date.now() - date.getTime() < 300 * DAY_MS ? thisYear : anyYear).format(date)
}

type Group = { day?: string; sender: Message['sender']; at: Date; messages: Message[] }

/** Notes written in one go belong together, under one time. */
function group(messages: Message[]) {
  const groups: Group[] = []
  let last: Date | undefined
  for (const message of messages) {
    const at = new Date(message.created_at)
    const newDay = at.toDateString() !== last?.toDateString()
    const current = groups.at(-1)
    if (current && !newDay && current.sender === message.sender && at.getTime() - current.at.getTime() < BREAK_MS) {
      current.messages.push(message)
      current.at = at
    } else {
      groups.push({ day: newDay ? dayName(at) : undefined, sender: message.sender, at, messages: [message] })
    }
    last = at
  }
  return groups
}

export default function Thread({ id }: { id: number }) {
  const router = useRouter()
  const { toast } = useAdmin()
  const listChanged = useListChanged()
  const path = `/admin/threads/${id}`
  const { data, error: loadError, reload, setData } = useLoad<Data>(path, 30_000)
  const { run, busy, error, setError } = useAction()
  const [draft, setDraft] = useState(drafts.get(id) ?? '')
  const askDelete = useRef<HTMLDialogElement>(null)
  const end = useRef<HTMLDivElement>(null)
  const count = data?.messages.length ?? 0
  const groups = useMemo(() => group(data?.messages ?? []), [data])

  useEffect(() => {
    end.current?.scrollIntoView({ block: 'end' })
  }, [count])

  const write = (text: string) => {
    setDraft(text)
    setError('')
    if (text) drafts.set(id, text)
    else drafts.delete(id)
  }

  const reply = () => {
    const body = draft.trim()
    if (!body) return setError('اول جوابت رو بنویس.')
    run(async () => {
      setData(await api<Data>(`${path}/replies`, { method: 'POST', json: { body } }))
      write('')
      listChanged()
    })
  }

  const patch = (change: Partial<Pick<Data, 'archived' | 'blocked'>>, done: string) =>
    run(async () => {
      setData(await api<Data>(path, { method: 'PATCH', json: change }))
      listChanged()
      toast(done)
    })

  const remove = () =>
    run(async () => {
      await api(path, { method: 'DELETE' })
      drafts.delete(id)
      router.replace('/admin/notes')
      listChanged()
      toast('گفتگو حذف شد.')
    })

  return (
    <div className={styles.thread} data-fullscreen>
      <header className={styles.threadHead}>
        <Link className={styles.back} href="/admin/notes" aria-label="برگشت به فهرست"><Icon name="back" /></Link>
        <Face id={id} />
        <div className={styles.who}>
          <h2>{nameOf(id)}</h2>
          {data && <small>{data.blocked ? 'گفتگو بسته‌ست' : `${count.toLocaleString('fa')} یادداشت`}</small>}
        </div>
        {data && (
          <div className={styles.threadActions}>
            <Button
              kind="plain"
              icon={data.archived ? 'unarchive' : 'archive'}
              onClick={() => patch({ archived: !data.archived }, data.archived ? 'از آرشیو دراومد.' : 'رفت توی آرشیو.')}
            >
              {data.archived ? 'از آرشیو دربیار' : 'آرشیو'}
            </Button>
            <Button
              kind="plain"
              icon={data.blocked ? 'openNotes' : 'closeNotes'}
              onClick={() =>
                patch({ blocked: !data.blocked }, data.blocked ? 'گفتگو دوباره بازه.' : 'گفتگو بسته شد. دیگه نمی‌تونه چیزی بفرسته.')
              }
            >
              {data.blocked ? 'باز کن' : 'ببند'}
            </Button>
            <Button kind="danger" icon="delete" onClick={() => askDelete.current?.showModal()}>حذف</Button>
          </div>
        )}
      </header>

      {!data ? (
        <Waiting error={loadError} onRetry={reload} />
      ) : (
        <>
          <div className={styles.messages}>
            {groups.map((g, i) => (
              <div key={i} className={g.sender === 'owner' ? styles.mine : styles.theirs}>
                {g.day && <h3>{g.day}</h3>}
                <span className="sr-only">{g.sender === 'owner' ? 'تو:' : 'فرستنده:'}</span>
                {g.messages.map((m, n) => <p key={n} dir="auto">{m.body}</p>)}
                <small>
                  <time dateTime={g.at.toISOString()}>{clock.format(g.at)}</time>
                  {g.sender === 'owner' && i === groups.length - 1 && <Seen seen={data.seen} />}
                </small>
              </div>
            ))}
            <div ref={end} />
          </div>

          <form
            className={styles.composer}
            onSubmit={(e) => {
              e.preventDefault()
              reply()
            }}
          >
            <ErrorText>{error}</ErrorText>
            <div>
              <textarea
                id="reply"
                aria-label="جواب"
                dir={draft ? 'auto' : 'rtl'}
                maxLength={2000}
                rows={1}
                value={draft}
                readOnly={busy}
                placeholder="جوابت رو بنویس"
                onChange={(e) => write(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) reply()
                }}
              />
              <Button type="submit" kind="primary" icon="send" iconOnly disabled={!draft.trim() || busy}>بفرست</Button>
            </div>
            <small className={styles.keys}><kbd dir="ltr">{/Mac/.test(navigator.userAgent) ? '⌘' : 'Ctrl'} + Enter</kbd> هم می‌فرسته</small>
          </form>

          <Confirm
            ref={askDelete}
            title="این گفتگو حذف بشه؟"
            text="همه‌ی یادداشت‌هاش، برای تو و برای فرستنده، برای همیشه پاک می‌شن."
            yes="حذف کن"
            onYes={remove}
          />
        </>
      )}
    </div>
  )
}
