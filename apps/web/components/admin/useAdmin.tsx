'use client'

import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { api, ApiError } from '@/lib/api-client'
import { explain } from '@/components/admin/errors'
import type { Overview } from '@/components/admin/types'

type Admin = {
  overview: Overview
  /** Refreshes the counts in the menu and on the first page. */
  refresh: () => Promise<void>
  signedOut: () => void
  toast: (text: string) => void
}

export const AdminContext = createContext<Admin | null>(null)

export function useAdmin() {
  const admin = useContext(AdminContext)
  if (!admin) throw new Error('useAdmin outside the panel')
  return admin
}

/** Fired when the server says a note arrived or moved. */
export const CHANGED = 'admin:changed'

/** Calls `check` every `ms`, on return to the tab and on news, but not in the background. */
export function useEvery(ms: number, check: () => void) {
  const latest = useRef(check)
  useEffect(() => {
    latest.current = check
  })
  useEffect(() => {
    if (!ms) return
    const run = () => {
      if (!document.hidden) latest.current()
    }
    const timer = setInterval(run, ms)
    document.addEventListener('visibilitychange', run)
    window.addEventListener(CHANGED, run)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', run)
      window.removeEventListener(CHANGED, run)
    }
  }, [ms])
}

/** Loads `path`, again when it changes and every `ms`. `data` is undefined until then. */
export function useLoad<T>(path: string, ms = 0) {
  const { signedOut } = useAdmin()
  const [state, setState] = useState<{ path: string; data: T } | null>(null)
  const [error, setError] = useState('')
  const wanted = useRef(path)

  const reload = useCallback(async () => {
    wanted.current = path
    try {
      const data = await api<T>(path)
      // A slow answer for a page they already left is thrown away.
      if (wanted.current !== path) return
      setState({ path, data })
      setError('')
    } catch (e) {
      if (wanted.current !== path) return
      if (e instanceof ApiError && e.status === 401) signedOut()
      else setError(explain(e))
    }
  }, [path, signedOut])

  useEffect(() => {
    reload()
  }, [reload])
  useEvery(ms, reload)

  const setData = useCallback((data: T) => setState({ path, data }), [path])
  return { data: state?.path === path ? state.data : undefined, error, reload, setData }
}

/** Runs a change, one at a time, and keeps its error for the page to show. */
export function useAction() {
  const { signedOut } = useAdmin()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const running = useRef(false)

  const run = useCallback(
    async (work: () => Promise<void>) => {
      if (running.current) return
      running.current = true
      setBusy(true)
      setError('')
      try {
        await work()
      } catch (e) {
        if (e instanceof ApiError && e.status === 401) signedOut()
        else setError(explain(e))
      }
      running.current = false
      setBusy(false)
    },
    [signedOut]
  )
  return { run, busy, error, setError }
}
