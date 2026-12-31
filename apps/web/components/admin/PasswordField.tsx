'use client'

import { useId, useState } from 'react'
import { Button } from '@/components/admin/ui'
import styles from './admin.module.css'

export const MIN_PASSWORD = 8

/** Why a new password can't be used yet, or nothing. */
export function checkPassword(password: string) {
  const length = [...password].length
  if (length >= MIN_PASSWORD) return ''
  return `رمز باید دست‌کم ${MIN_PASSWORD.toLocaleString('fa')} حرف باشه. چند تا کلمه پشت هم هم خوبه.`
}

type Props = {
  name: string
  label: string
  note?: string
  /** A password being chosen, so password managers offer to make one. */
  isNew?: boolean
  value: string
  onChange: (value: string) => void
}

/** Can be shown while typing, which is why it's never asked twice. */
export default function PasswordField({ name, label, note, isNew, value, onChange }: Props) {
  const id = useId()
  const [shown, setShown] = useState(false)

  return (
    <div className={styles.field}>
      <label htmlFor={id}>{label}</label>
      <div className={styles.password}>
        <input
          id={id}
          name={name}
          type={shown ? 'text' : 'password'}
          dir="ltr"
          maxLength={isNew ? 128 : 256}
          autoComplete={isNew ? 'new-password' : 'current-password'}
          autoCapitalize="none"
          spellCheck={false}
          aria-describedby={note ? `${id}-note` : undefined}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
        <Button kind="plain" icon={shown ? 'hide' : 'show'} iconOnly onClick={() => setShown(!shown)}>
          {shown ? `پنهان کردن ${label}` : `نشون دادن ${label}`}
        </Button>
      </div>
      {note && <small id={`${id}-note`}>{note}</small>}
    </div>
  )
}

/** Lets password managers file the password under a name. */
export function Username() {
  return <input type="text" name="username" autoComplete="username" defaultValue="mahdi" hidden readOnly />
}
