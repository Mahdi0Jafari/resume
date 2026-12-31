'use client'

import { useCallback, useEffect, useState } from 'react'
import { api, ApiError } from '@/lib/api-client'
import { explain } from '@/components/admin/errors'
import PasswordField, { checkPassword, MIN_PASSWORD, Username } from '@/components/admin/PasswordField'
import Portrait from '@/components/admin/Portrait'
import { Button, ErrorText, Waiting } from '@/components/admin/ui'
import styles from './admin.module.css'

export default function SignIn({ onDone }: { onDone: () => Promise<void> }) {
  const [isSet, setIsSet] = useState<boolean | null>(null)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    try {
      setIsSet((await api<{ is_set: boolean }>('/admin/password')).is_set)
      setError('')
    } catch (e) {
      setError(explain(e))
    }
  }, [])
  useEffect(() => {
    load()
  }, [load])

  if (isSet === null) return <Waiting error={error} onRetry={load} />
  return (
    <main className={styles.signIn}>
      <SignInForm key={String(isSet)} first={!isSet} onDone={onDone} onChanged={load} />
    </main>
  )
}

type Props = {
  /** Nobody has chosen a password yet. */
  first: boolean
  onDone: () => Promise<void>
  /** The panel turned out to have a password after all, or none. */
  onChanged: () => Promise<void>
}

function SignInForm({ first, onDone, onChanged }: Props) {
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async () => {
    if (busy) return
    const problem = first ? checkPassword(password) : !password && 'رمز رو وارد کن.'
    if (problem) return setError(problem)
    setBusy(true)
    setError('')
    try {
      if (first) await api('/admin/password', { method: 'PUT', json: { password } })
      else await api('/admin/session', { method: 'POST', json: { password } })
      await onDone()
    } catch (e) {
      setError(explain(e))
      if (e instanceof ApiError && e.status === 409) await onChanged()
    }
    setBusy(false)
  }

  return (
    <form
      className={styles.card}
      onSubmit={(e) => {
        e.preventDefault()
        submit()
      }}
    >
      <Portrait eyes="smile" mouth="smile" round />
      <h1>{first ? 'رمز پنلت رو بذار' : 'پنل مهدی'}</h1>
      {first && <p>از این به بعد با همین رمز وارد می‌شی.</p>}
      <Username />
      <PasswordField
        name="password"
        label="رمز"
        note={first ? `دست‌کم ${MIN_PASSWORD.toLocaleString('fa')} حرف.` : undefined}
        isNew={first}
        value={password}
        onChange={(value) => {
          setPassword(value)
          setError('')
        }}
      />
      <ErrorText>{error}</ErrorText>
      <Button type="submit" kind="primary">{busy ? 'یه لحظه…' : first ? 'ذخیره کن و وارد شو' : 'ورود'}</Button>
      {!first && (
        <details className={styles.forgot}>
          <summary>رمزم یادم نیست</summary>
          <p>توی Coolify، ترمینال سرویس api رو باز کن و این رو بزن. بعدش همین صفحه ازت رمز جدید می‌خواد.</p>
          <code dir="ltr">python -m scripts.reset_password</code>
        </details>
      )}
    </form>
  )
}
