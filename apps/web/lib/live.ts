const FIRST_WAIT = 1000
const LONGEST_WAIT = 30_000
// The server says something at least every 25 seconds; silence means the line is dead.
const DEAD_AFTER = 60_000

/**
 * Runs `onChange` when the server says something moved, and on every reconnect.
 * Uses fetch instead of EventSource, which can't send the visitor's key.
 */
export function listen(path: string, headers: Record<string, string>, onChange: () => void) {
  let stopped = false
  let line: AbortController | null = null
  let wait = FIRST_WAIT
  let again: ReturnType<typeof setTimeout>

  const connect = async () => {
    line = new AbortController()
    let dead: ReturnType<typeof setTimeout> | undefined
    const alive = () => {
      clearTimeout(dead)
      dead = setTimeout(() => line?.abort(), DEAD_AFTER)
    }
    try {
      alive()
      const res = await fetch(`/api/v1${path}`, { headers, cache: 'no-store', signal: line.signal })
      // Signed out, or the thread is gone: nothing to wait for.
      if (res.status === 401 || res.status === 404) return clearTimeout(dead)
      if (!res.ok || !res.body) throw new Error(`Status ${res.status}`)
      const reader = res.body.getReader()
      const decoder = new TextDecoder()
      let text = ''
      for (;;) {
        const { done, value } = await reader.read()
        if (done) break
        alive()
        wait = FIRST_WAIT
        const events = (text + decoder.decode(value, { stream: true })).split('\n\n')
        text = events.pop() ?? ''
        if (events.some((event) => event.startsWith('data:'))) onChange()
      }
    } catch {
      // Offline, a deploy, a sleeping phone: try again below.
    }
    clearTimeout(dead)
    if (stopped) return
    again = setTimeout(connect, wait)
    wait = Math.min(wait * 2, LONGEST_WAIT)
  }

  connect()
  return () => {
    stopped = true
    clearTimeout(again)
    line?.abort()
  }
}
