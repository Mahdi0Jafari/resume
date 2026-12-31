'use client'

import { useEffect, useRef, useState } from 'react'
import { api, ApiError } from '@/lib/api-client'
import { explain } from '@/components/admin/errors'
import { useAction, useAdmin, useLoad } from '@/components/admin/useAdmin'
import { Button, Card, Confirm, ErrorText, Switch, Waiting } from '@/components/admin/ui'
import type { Telegram as Config } from '@/components/admin/types'
import styles from './admin.module.css'

const PATH = '/admin/telegram'
const LINK_CHECK_MS = 3000

export default function Telegram() {
  const { toast, refresh } = useAdmin()
  const { data: config, error: loadError, reload, setData } = useLoad<Config>(PATH)
  const { run, busy, error, setError } = useAction()
  const [editing, setEditing] = useState(false)
  const [token, setToken] = useState('')
  const [link, setLink] = useState('')
  const askRemove = useRef<HTMLDialogElement>(null)

  const update = (next: Config) => {
    setData(next)
    refresh()
  }

  // After opening the bot, wait here for its /start to arrive.
  const latest = useRef(update)
  useEffect(() => {
    latest.current = update
  })
  useEffect(() => {
    if (!link) return
    const timer = setInterval(async () => {
      if (document.hidden) return
      try {
        const next = await api<Config>(`${PATH}/link/check`, { method: 'POST' })
        if (next.connected) {
          latest.current(next)
          setLink('')
          toast('وصل شد.')
        }
      } catch (e) {
        if (e instanceof ApiError && e.status === 0) return
        setLink('')
        setError(explain(e))
      }
    }, LINK_CHECK_MS)
    return () => clearInterval(timer)
  }, [link, setError, toast])

  if (!config) {
    return (
      <Card title="خبر تلگرام">
        <Waiting error={loadError} onRetry={reload} />
      </Card>
    )
  }

  const patch = (change: Partial<Config>) =>
    run(async () => update(await api<Config>(PATH, { method: 'PATCH', json: change })))

  if (!config.configured || config.needs_token || editing) {
    return (
      <Card title="خبر تلگرام" note="با ربات خودت، هر یادداشت جدید رو توی تلگرام خبرت می‌کنه.">
        <form
          className={styles.stack}
          onSubmit={(e) => {
            e.preventDefault()
            if (!token.trim()) return setError('توکن رو وارد کن.')
            run(async () => {
              update(await api<Config>(PATH, { method: 'PUT', json: { token } }))
              setToken('')
              setEditing(false)
            })
          }}
        >
          <p>
            توی تلگرام به{' '}
            <a href="https://t.me/BotFather" target="_blank" rel="noopener noreferrer" dir="ltr">@BotFather</a> پیام{' '}
            <bdi dir="ltr">/newbot</bdi> بده و توکنی که می‌ده رو اینجا بذار.
          </p>
          <label htmlFor="token">توکن ربات</label>
          <input
            id="token"
            type="password"
            dir="ltr"
            autoComplete="off"
            aria-describedby="token-note"
            value={token}
            onChange={(e) => {
              setToken(e.target.value)
              setError('')
            }}
          />
          <small id="token-note">رمزشده ذخیره می‌شه و دیگه نشونش نمی‌دیم.</small>
          <ErrorText>{error || (config.needs_token ? 'کلید سرور عوض شده. توکن ربات رو دوباره وارد کن.' : '')}</ErrorText>
          <div className={styles.saveBar}>
            <Button type="submit" kind="primary">{busy ? 'دارم چک می‌کنم…' : 'ذخیره کن'}</Button>
            {editing && <Button onClick={() => setEditing(false)}>بی‌خیال</Button>}
          </div>
        </form>
      </Card>
    )
  }

  return (
    <Card
      title="خبر تلگرام"
      note={
        <>
          <bdi dir="ltr">@{config.bot_username}</bdi>
          {config.connected ? `، خبرها برای ${config.chat_name || 'تو'} میاد` : '، هنوز به تلگرام خودت وصل نشده'}
        </>
      }
    >
      {config.connected ? (
        <>
          <Switch
            label="خبرم کن"
            note="برای هر یادداشت جدید"
            on={config.enabled}
            onChange={() => patch({ enabled: !config.enabled })}
          />
          <Switch
            label="متن یادداشت هم بیاد"
            note="روشن باشه، متن از سرورهای تلگرام رد می‌شه."
            on={config.include_text}
            onChange={() => patch({ include_text: !config.include_text })}
          />
        </>
      ) : link ? (
        <>
          <p>ربات رو باز کن و Start رو بزن. همین‌جا منتظرم.</p>
          <a className={`${styles.button} ${styles.primary}`} href={link} target="_blank" rel="noopener noreferrer">ربات رو باز کن</a>
        </>
      ) : (
        <Button
          kind="primary"
          onClick={() => run(async () => setLink((await api<{ url: string }>(`${PATH}/link`, { method: 'POST' })).url))}
        >
          وصل کن به تلگرام خودم
        </Button>
      )}
      <ErrorText>{error}</ErrorText>
      <div className={styles.saveBar}>
        {config.connected && (
          <Button
            icon="send"
            onClick={() =>
              run(async () => {
                await api(`${PATH}/test`, { method: 'POST' })
                toast('فرستادم. تلگرامت رو ببین.')
              })
            }
          >
            خبر آزمایشی
          </Button>
        )}
        <Button kind="plain" icon="key" onClick={() => setEditing(true)}>توکن رو عوض کن</Button>
        <Button kind="danger" icon="unlink" onClick={() => askRemove.current?.showModal()}>ربات رو جدا کن</Button>
      </div>
      <Confirm
        ref={askRemove}
        title="ربات جدا بشه؟"
        text="توکنش پاک می‌شه و دیگه از یادداشت‌های جدید خبر نمی‌گیری."
        yes="جدا کن"
        onYes={() =>
          run(async () => {
            await api(PATH, { method: 'DELETE' })
            setLink('')
            update(await api<Config>(PATH))
          })
        }
      />
    </Card>
  )
}
