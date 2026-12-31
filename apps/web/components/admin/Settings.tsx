'use client'

import { useState } from 'react'
import { api } from '@/lib/api-client'
import Icon from '@/components/admin/Icon'
import PasswordField, { checkPassword, MIN_PASSWORD, Username } from '@/components/admin/PasswordField'
import Telegram from '@/components/admin/Telegram'
import { ago } from '@/components/admin/ago'
import { useAction, useAdmin, useLoad } from '@/components/admin/useAdmin'
import { Button, Card, ErrorText, Page, Waiting } from '@/components/admin/ui'
import type { Device } from '@/components/admin/types'
import styles from './admin.module.css'

export default function Settings() {
  // A new password signs the other devices out, so their list is loaded again.
  const [passwordChanges, setPasswordChanges] = useState(0)

  return (
    <Page title="تنظیمات">
      <div className={styles.columns}>
        <Telegram />
        <div className={styles.stack}>
          <Devices key={passwordChanges} />
          <Password onChanged={() => setPasswordChanges(passwordChanges + 1)} />
        </div>
      </div>
    </Page>
  )
}

function Devices() {
  const { toast, signedOut } = useAdmin()
  const { data, error: loadError, reload } = useLoad<Device[]>('/admin/devices')
  const { run, error } = useAction()

  return (
    <Card title="دستگاه‌های واردشده" note="هر کدوم رو نشناختی، خارجش کن.">
      {!data ? (
        <Waiting error={loadError} onRetry={reload} />
      ) : (
        <ul className={styles.devices}>
          {data.map((d) => (
            <li key={d.id}>
              <Icon name="device" />
              <span>
                <b dir="ltr">{d.name || 'نامشخص'}</b>
                <small>{d.current ? 'همین دستگاه' : `آخرین استفاده ${ago(d.last_used_at)}`}</small>
              </span>
              <Button
                kind={d.current ? 'secondary' : 'danger'}
                icon="signOut"
                onClick={() =>
                  run(async () => {
                    if (d.current) {
                      await api('/admin/session', { method: 'DELETE' })
                      return signedOut()
                    }
                    await api(`/admin/devices/${d.id}`, { method: 'DELETE' })
                    await reload()
                    toast('خارج شد.')
                  })
                }
              >
                خروج
              </Button>
            </li>
          ))}
        </ul>
      )}
      <ErrorText>{error}</ErrorText>
    </Card>
  )
}

function Password({ onChanged }: { onChanged: () => void }) {
  const { toast } = useAdmin()
  const { run, busy, error, setError } = useAction()
  const [current, setCurrent] = useState('')
  const [password, setPassword] = useState('')

  return (
    <Card title="رمز پنل" note="با عوض کردنش، دستگاه‌های دیگه خارج می‌شن.">
      <form
        className={styles.stack}
        onSubmit={(e) => {
          e.preventDefault()
          if (!current) return setError('رمز فعلی رو وارد کن.')
          const problem = checkPassword(password)
          if (problem) return setError(problem)
          run(async () => {
            await api('/admin/password', { method: 'POST', json: { current, password } })
            setCurrent('')
            setPassword('')
            onChanged()
            toast('رمز عوض شد.')
          })
        }}
      >
        <Username />
        <PasswordField
          name="current-password"
          label="رمز فعلی"
          value={current}
          onChange={(value) => {
            setCurrent(value)
            setError('')
          }}
        />
        <PasswordField
          name="new-password"
          label="رمز جدید"
          note={`دست‌کم ${MIN_PASSWORD.toLocaleString('fa')} حرف.`}
          isNew
          value={password}
          onChange={(value) => {
            setPassword(value)
            setError('')
          }}
        />
        <ErrorText>{error}</ErrorText>
        <div className={styles.saveBar}>
          <Button type="submit" kind="primary">{busy ? 'یه لحظه…' : 'رمز رو عوض کن'}</Button>
        </div>
      </form>
    </Card>
  )
}
