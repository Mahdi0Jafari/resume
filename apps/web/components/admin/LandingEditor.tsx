'use client'

import { useRef, useState } from 'react'
import { api } from '@/lib/api-client'
import Character from '@/components/landing/Character'
import { DEFAULT_LANDING, MOODS, type Landing, type Line, type Mood } from '@/lib/landing'
import { useAction, useAdmin, useLoad } from '@/components/admin/useAdmin'
import { Button, Card, Confirm, ErrorText, Page, useUnsaved, Waiting } from '@/components/admin/ui'
import styles from './admin.module.css'

const PATH = '/admin/landing'
const MAX_LINES = 6
const LABELS: Record<Mood, string> = {
  hello: 'سلام',
  smile: 'لبخند',
  calm: 'آروم',
  think: 'توی فکر',
  surprised: 'متعجب',
  laugh: 'خنده',
}
const SOON = 'تا یکی دو دقیقه‌ی دیگه روی سایت میاد.'

const nothing = () => {}

type Row = Line & { key: number }
let nextKey = 0
const toRows = (lines: Line[]): Row[] => lines.map((line) => ({ ...line, key: nextKey++ }))
const toLines = (rows: Row[]): Line[] => rows.map(({ text, mood }) => ({ text: text.trim(), mood }))

export default function LandingEditor() {
  const { data, error, reload, setData } = useLoad<Landing | null>(PATH)

  return (
    <Page title="صفحه‌ی اول">
      {data === undefined ? (
        <Waiting error={error} onRetry={reload} />
      ) : (
        <Editor key={JSON.stringify(data)} saved={data} onSaved={setData} />
      )}
    </Page>
  )
}

function Editor({ saved, onSaved }: { saved: Landing | null; onSaved: (landing: Landing | null) => void }) {
  const start = saved ?? DEFAULT_LANDING
  const { toast } = useAdmin()
  const { run, busy, error, setError } = useAction()
  const [rows, setRows] = useState(() => toRows(start.lines))
  const [replyTime, setReplyTime] = useState(start.reply_time)
  const [shown, setShown] = useState(0)
  const askReset = useRef<HTMLDialogElement>(null)
  const pocket = useRef<HTMLSpanElement>(null)

  const current: Landing = { lines: toLines(rows), reply_time: replyTime.trim() }
  const dirty = JSON.stringify(current) !== JSON.stringify({ lines: start.lines, reply_time: start.reply_time })
  useUnsaved(dirty)

  const change = (index: number, part: Partial<Line>) => {
    setRows(rows.map((row, i) => (i === index ? { ...row, ...part } : row)))
    setShown(index)
    setError('')
  }
  const move = (index: number, by: number) => {
    const next = [...rows]
    next.splice(index + by, 0, ...next.splice(index, 1))
    setRows(next)
    setShown(index + by)
  }
  const preview = rows[Math.min(shown, rows.length - 1)]

  const save = () => {
    if (current.lines.some((line) => !line.text)) return setError('یکی از جمله‌ها خالیه. پرش کن یا حذفش کن.')
    if (!current.reply_time) return setError('بنویس معمولاً کی جواب می‌دی.')
    run(async () => {
      onSaved(await api<Landing>(PATH, { method: 'PUT', json: current }))
      toast(`ذخیره شد. ${SOON}`)
    })
  }

  return (
    <>
      <form
        className={styles.columns}
        onSubmit={(e) => {
          e.preventDefault()
          save()
        }}
      >
        <div className={styles.stack}>
          <Card title="حرف‌هاش" note="به همین ترتیب گفته می‌شن، هر کدوم حدود چهار ثانیه.">
            <ol className={styles.lines}>
              {rows.map((row, i) => (
                <li key={row.key} onFocus={() => setShown(i)} className={i === shown ? styles.lineShown : undefined}>
                  <div className={styles.lineTop}>
                    <input
                      aria-label={`جمله‌ی ${(i + 1).toLocaleString('fa')}`}
                      dir="auto"
                      maxLength={80}
                      value={row.text}
                      onChange={(e) => change(i, { text: e.target.value })}
                    />
                    <div>
                      <Button kind="plain" icon="up" iconOnly disabled={i === 0} onClick={() => move(i, -1)}>ببر بالا</Button>
                      <Button kind="plain" icon="down" iconOnly disabled={i === rows.length - 1} onClick={() => move(i, 1)}>ببر پایین</Button>
                      <Button
                        kind="danger"
                        icon="delete"
                        iconOnly
                        disabled={rows.length === 1}
                        onClick={() => {
                          setRows(rows.filter((r) => r.key !== row.key))
                          setShown(Math.max(0, i - 1))
                        }}
                      >
                        حذف جمله
                      </Button>
                    </div>
                  </div>
                  <div className={styles.moods} role="radiogroup" aria-label="حالت چهره">
                    {(Object.keys(MOODS) as Mood[]).map((mood) => (
                      <label key={mood}>
                        <input
                          type="radio"
                          name={`mood-${row.key}`}
                          className="sr-only"
                          checked={row.mood === mood}
                          onChange={() => change(i, { mood })}
                        />
                        <span>{LABELS[mood]}</span>
                      </label>
                    ))}
                  </div>
                </li>
              ))}
            </ol>
            {rows.length < MAX_LINES && (
              <Button
                icon="add"
                onClick={() => {
                  setRows([...rows, { text: '', mood: 'calm', key: nextKey++ }])
                  setShown(rows.length)
                }}
              >
                جمله‌ی جدید
              </Button>
            )}
          </Card>
          <Card title="زمان جواب دادن" note="به هر کسی که برات می‌نویسه گفته می‌شه.">
            <label className={styles.sentence} dir="ltr">
              Give me
              <input aria-label="زمان جواب دادن" maxLength={40} value={replyTime} onChange={(e) => {
                setReplyTime(e.target.value)
                setError('')
              }} />
            </label>
          </Card>
          <div className={`${styles.saveBar} ${dirty ? styles.sticky : ''}`}>
            <Button type="submit" kind="primary" disabled={!dirty}>{busy ? 'یه لحظه…' : dirty ? 'ذخیره کن' : 'ذخیره شده'}</Button>
            {saved && <Button onClick={() => askReset.current?.showModal()}>برگرد به متن اولیه</Button>}
            <ErrorText>{error}</ErrorText>
          </div>
        </div>

        {/* The real character, so what you see is what the page does. */}
        <div className={styles.preview} aria-hidden inert>
          <Character {...MOODS[preview.mood].enter} onGlitch={nothing} note="none" noteRef={pocket} onNote={nothing} />
          <p dir="auto" className="font-landing-serif">{preview.text || '…'}</p>
        </div>
      </form>

        <Confirm
          ref={askReset}
          title="برگرده به متن اولیه؟"
          text="جمله‌هایی که اینجا نوشتی پاک می‌شن."
          yes="برگردون"
          onYes={() =>
            run(async () => {
              await api(PATH, { method: 'DELETE' })
              onSaved(null)
              toast(`برگشت به متن اولیه. ${SOON}`)
            })
          }
        />
    </>
  )
}
