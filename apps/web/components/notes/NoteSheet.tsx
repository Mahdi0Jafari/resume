'use client'

import { useEffect, useRef, useState } from 'react'
import { ApiError, type Message } from '@/lib/api-client'
import { noteFont } from '@/lib/noteFont'
import { foldPaper } from '@/components/notes/foldPaper'
import KeepLink from '@/components/notes/KeepLink'
import styles from './NoteSheet.module.css'

const MAX = 2000
const DRAFT = 'note-draft'

const ERRORS: Record<string, string> = {
  offline: 'It didn’t send. Your note is still here, try again.',
  too_many: 'That’s a lot of notes at once. Try again in a few minutes.',
  waiting: 'You’ve left ten notes. Let me answer first.',
  closed: 'These notes are closed.',
  not_found: 'Our old notes are gone. Send again to start fresh.',
}

type Props = {
  open: boolean
  messages: Message[]
  closed: boolean
  onClose: () => void
  onSend: (body: string, website: string) => Promise<void>
  /** Where the folded note goes. */
  getPocket: () => HTMLElement | null
  link: string
  /** Finishes "Give me …". */
  replyTime: string
}

/** A sheet of paper to write on. Sent notes fold up and go in his pocket. */
export default function NoteSheet({
  open, messages, closed, onClose, onSend, getPocket, link, replyTime,
}: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const paper = useRef<HTMLDivElement>(null)
  const thread = useRef<HTMLDivElement>(null)
  const area = useRef<HTMLTextAreaElement>(null)
  const trap = useRef<HTMLInputElement>(null)
  const [draft, setDraft] = useState('')
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState(false)
  // Keeps the paper from changing under the visitor while it folds away.
  const [shown, setShown] = useState(messages)
  useEffect(() => {
    if (!sending) setShown(messages)
  }, [messages, sending])

  // A phone may drop the tab while they look something up; keep what they wrote.
  useEffect(() => {
    try {
      setDraft(sessionStorage.getItem(DRAFT) ?? '')
    } catch {}
  }, [])

  const write = (text: string) => {
    setDraft(text)
    setError('')
    setSent(false)
    try {
      if (text) sessionStorage.setItem(DRAFT, text)
      else sessionStorage.removeItem(DRAFT)
    } catch {}
  }

  useEffect(() => {
    if (!sent) return
    const timer = setTimeout(() => setSent(false), 4000)
    return () => clearTimeout(timer)
  }, [sent])

  const hasNotes = useRef(false)
  useEffect(() => {
    hasNotes.current = messages.length > 0
  }, [messages])

  // Native modal: focus stays inside, Escape and Android's Back close it, and
  // focus returns to where it was.
  useEffect(() => {
    const el = dialog.current
    if (!el) return
    if (open && !el.open) {
      const sheet = paper.current
      const pocket = getPocket()
      const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      const unfold = hasNotes.current && sheet && pocket && !still
      el.toggleAttribute('data-unfolding', !!unfold)
      el.showModal()
      if (!hasNotes.current) {
        area.current?.focus({ preventScroll: true })
      } else {
        // There is something to read first; don't raise the keyboard over it.
        thread.current?.focus({ preventScroll: true })
      }
      if (unfold) {
        sheet.style.visibility = 'hidden'
        // The pocket's paper slides out, then this takes over.
        setTimeout(() => foldPaper(sheet, pocket, true), 300)
      }
    } else if (!open && el.open) el.close()
  }, [open, getPocket])

  useEffect(() => {
    if (open && thread.current) thread.current.scrollTop = thread.current.scrollHeight
  }, [open, shown])

  // Stay above the on-screen keyboard.
  useEffect(() => {
    const view = window.visualViewport
    if (!open || !view) return
    const root = document.documentElement
    const stage = document.querySelector('.character-stage')
    const lift = 8 - (stage?.getBoundingClientRect().top ?? 8)
    root.style.setProperty('--stage-lift', `${lift}px`)
    const fit = () => {
      const covered = Math.max(0, window.innerHeight - view.height - view.offsetTop)
      root.style.setProperty('--note-bottom', `${covered}px`)
      root.style.setProperty('--note-room', `${view.height}px`)
      root.classList.toggle('note-typing', covered > 120)
    }
    fit()
    view.addEventListener('resize', fit)
    view.addEventListener('scroll', fit)
    return () => {
      view.removeEventListener('resize', fit)
      view.removeEventListener('scroll', fit)
      root.classList.remove('note-typing')
      root.style.removeProperty('--note-bottom')
      root.style.removeProperty('--note-room')
      root.style.removeProperty('--stage-lift')
    }
  }, [open])

  const fold = async () => {
    const from = paper.current
    const to = getPocket()
    if (!from || !to || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    area.current?.blur()
    // Let the keyboard slide away first, so that the pocket holds still.
    if (document.documentElement.classList.contains('note-typing')) {
      await new Promise((resolve) => setTimeout(resolve, 600))
    }
    await foldPaper(from, to)
  }

  const submit = async () => {
    const body = draft.trim()
    if (sending) return
    if (!body) {
      setError('Write something first.')
      area.current?.focus()
      return
    }
    setSending(true)
    setError('')
    try {
      const first = messages.length === 0
      await onSend(body, trap.current?.value ?? '')
      if (first) await fold()
      write('')
      if (first) {
        onClose()
        dialog.current?.close()
      } else {
        // Mid-conversation the paper stays open, ready for the next line.
        setSent(true)
        area.current?.focus({ preventScroll: true })
      }
    } catch (e) {
      const code = e instanceof ApiError ? e.code : ''
      setError(ERRORS[code] ?? 'It didn’t send. Try again in a moment.')
    } finally {
      setSending(false)
    }
  }

  const started = shown.length > 0
  const answered = shown[shown.length - 1]?.sender === 'owner'

  return (
    <dialog
      ref={dialog}
      className={`${styles.dialog} ${noteFont}`}
      aria-label={started ? 'Our notes' : 'Leave me a note'}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === dialog.current) dialog.current.close()
      }}
    >
      <div ref={paper} className={styles.shadow}>
        <form
          className={styles.paper}
          noValidate
          onSubmit={(e) => {
            e.preventDefault()
            submit()
          }}
        >
          {started && (
            <div ref={thread} className={styles.thread} tabIndex={0} role="log" aria-label="Notes so far">
              {shown.map((m, i) => (
                <div key={i} className={m.sender === 'owner' ? styles.his : styles.yours}>
                  <span className={styles.who}>{m.sender === 'owner' ? 'Mahdi' : 'You'}</span>
                  <p dir="auto">{m.body}</p>
                </div>
              ))}
            </div>
          )}

          {!closed && (
            <textarea
              ref={area}
              className={styles.area}
              dir="auto"
              value={draft}
              maxLength={MAX}
              readOnly={sending}
              aria-label="Your note"
              aria-describedby="note-hint"
              aria-invalid={!!error}
              placeholder={started ? (answered ? 'Write back' : 'Add something') : 'Write anything. No name needed.'}
              onChange={(e) => write(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) submit()
              }}
            />
          )}
          {/* Only bots fill this in. */}
          <input ref={trap} className={styles.trap} name="website" tabIndex={-1} autoComplete="off" aria-hidden />

          <div className={styles.foot}>
            <div id="note-hint" className={styles.hint} aria-live="polite">
              {error ? (
                <span className={styles.error}>{error}</span>
              ) : closed ? (
                ERRORS.closed
              ) : draft.length > MAX - 200 ? (
                `${MAX - draft.length} characters left`
              ) : sent ? (
                `Sent. Give me ${replyTime}.`
              ) : started ? (
                <KeepLink link={link} className={styles.link} />
              ) : (
                `I read these myself. Give me ${replyTime}.`
              )}
            </div>
            {!closed && (
              <button type="submit" className={styles.send} aria-disabled={sending}>
                {sending ? 'Sending' : 'Send'}
              </button>
            )}
          </div>
          <button type="button" className={styles.close} aria-label="Close" onClick={() => dialog.current?.close()}>
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden>
              <path d="M2 2l12 12M14 2L2 14" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          </button>
        </form>
      </div>
    </dialog>
  )
}
