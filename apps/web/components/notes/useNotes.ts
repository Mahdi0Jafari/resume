'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { api, ApiError, type Message } from '@/lib/api-client'
import { listen } from '@/lib/live'

type Thread = { messages: Message[]; unread: boolean; closed: boolean }

const STORE = 'note-key'
const COOKIE = 'note_key'
const CHECK_MS = 60_000
// In a background tab, only every fifth check goes out.
const HIDDEN_EVERY = 5

const auth = (key: string) => ({ 'X-Note-Key': key })

function remember(key: string | null) {
  try {
    if (key) localStorage.setItem(STORE, key)
    else localStorage.removeItem(STORE)
  } catch {
    // Storage is blocked: the cookie and the private link still work.
  }
  if (!key) document.cookie = `${COOKIE}=; Max-Age=0; Path=/; Secure; SameSite=Strict`
}

/** The server keeps a copy in a cookie, because Safari clears storage weekly. */
function recall() {
  let saved: string | null = null
  try {
    saved = localStorage.getItem(STORE)
  } catch {}
  return saved ?? new RegExp(`(?:^|; )${COOKIE}=([\\w-]+)`).exec(document.cookie)?.[1] ?? null
}

/** The visitor's correspondence. The key is the only thing tying it to them. */
export function useNotes(onLinkOpened: () => void) {
  const [key, setKey] = useState<string | null>(null)
  const [thread, setThread] = useState<Thread | null>(null)
  const opened = useRef(onLinkOpened)
  useEffect(() => {
    opened.current = onLinkOpened
  })

  const forget = useCallback(() => {
    remember(null)
    setKey(null)
    setThread(null)
  }, [])

  const refresh = useCallback(
    async (k: string) => {
      try {
        setThread(await api<Thread>('/notes', { headers: auth(k) }))
        return true
      } catch (error) {
        if (error instanceof ApiError && error.status === 404) forget()
        return false
      }
    },
    [forget]
  )

  useEffect(() => {
    // The key travels after the #, which browsers never send to any server.
    const fromLink = /^#note=([\w-]{20,64})$/.exec(location.hash)?.[1]
    if (fromLink) history.replaceState(history.state, '', location.pathname + location.search)
    const k = fromLink ?? recall()
    if (!k) return
    setKey(k)
    refresh(k).then((ok) => {
      if (ok && fromLink) {
        remember(k)
        opened.current()
      }
    })
  }, [refresh])

  // Their answer shows up the moment it's sent.
  useEffect(() => {
    if (!key) return
    return listen('/notes/live', auth(key), () => refresh(key))
  }, [key, refresh])

  // In case that line is blocked, also look now and then, and on return to the tab.
  useEffect(() => {
    if (!key) return
    let ticks = 0
    const check = () => {
      if (!document.hidden) refresh(key)
    }
    const timer = setInterval(() => {
      if (!document.hidden || ++ticks % HIDDEN_EVERY === 0) refresh(key)
    }, CHECK_MS)
    document.addEventListener('visibilitychange', check)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', check)
    }
  }, [key, refresh])

  const send = useCallback(
    async (body: string, website: string) => {
      try {
        const res = await api<Thread & { key: string | null }>('/notes', {
          method: 'POST',
          json: { body, website },
          headers: key ? auth(key) : {},
        })
        if (res.key) {
          setKey(res.key)
          remember(res.key)
        }
        setThread(res)
      } catch (error) {
        if (key && error instanceof ApiError && error.status === 404) forget()
        throw error
      }
    },
    [key, forget]
  )

  const markSeen = useCallback(() => {
    if (!key || !thread?.unread) return
    setThread({ ...thread, unread: false })
    api('/notes/seen', { method: 'POST', headers: auth(key) }).catch(() => {})
  }, [key, thread])

  // Say so in the tab's title when an answer arrives while they're elsewhere.
  const unread = thread?.unread ?? false
  useEffect(() => {
    if (!unread) return
    const title = document.title
    document.title = 'I wrote back · Mahdi'
    return () => {
      document.title = title
    }
  }, [unread])

  return { thread, send, markSeen, link: key ? `${location.origin}/#note=${key}` : '' }
}
