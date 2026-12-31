'use client'

import { forwardRef, useEffect, type ButtonHTMLAttributes, type ReactNode } from 'react'
import Icon, { type IconName } from '@/components/admin/Icon'
import styles from './admin.module.css'

const cx = (...names: (string | false | undefined)[]) => names.filter(Boolean).join(' ')

/** The frame of an ordinary page: a title, what can be done, and the content. */
export function Page({ title, actions, children }: { title: string; actions?: ReactNode; children: ReactNode }) {
  return (
    <div className={styles.page}>
      <header className={styles.pageHead}>
        <h1>{title}</h1>
        {actions}
      </header>
      {children}
    </div>
  )
}

export function Card({ title, note, action, children }: { title?: ReactNode; note?: ReactNode; action?: ReactNode; children?: ReactNode }) {
  return (
    <section className={styles.card}>
      {title && (
        <header className={styles.cardHead}>
          <div>
            <h2>{title}</h2>
            {note && <p>{note}</p>}
          </div>
          {action}
        </header>
      )}
      {children}
    </section>
  )
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  kind?: 'primary' | 'secondary' | 'plain' | 'danger'
  icon?: IconName
  /** Shows only the icon; `children` becomes its spoken name. */
  iconOnly?: boolean
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { kind = 'secondary', icon, iconOnly, children, className, type = 'button', ...rest }, ref
) {
  return (
    <button ref={ref} type={type} className={cx(styles.button, styles[kind], iconOnly && styles.iconOnly, icon === 'send' && styles.flipped, className)} {...rest}>
      {icon && <Icon name={icon} />}
      {iconOnly ? <span className="sr-only">{children}</span> : children}
    </button>
  )
})

export function Switch({ label, note, on, onChange }: { label: string; note: string; on: boolean; onChange: () => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} className={styles.switch} onClick={onChange}>
      <span>
        <b>{label}</b>
        <small>{note}</small>
      </span>
      <i aria-hidden />
    </button>
  )
}

export function Empty({ icon, children }: { icon: IconName; children: ReactNode }) {
  return (
    <div className={styles.empty}>
      <Icon name={icon} />
      <p>{children}</p>
    </div>
  )
}

/** While something loads, or when it couldn't. */
export function Waiting({ error, onRetry }: { error: string; onRetry: () => void }) {
  if (!error) return <div className={styles.loading} role="status"><span className="sr-only">یه لحظه…</span></div>
  return (
    <div className={styles.empty} role="alert">
      <Icon name="warning" />
      <p>{error}</p>
      <Button onClick={onRetry}>دوباره امتحان کن</Button>
    </div>
  )
}

export function ErrorText({ children }: { children: string }) {
  return <p className={styles.error} role="alert">{children}</p>
}

type ConfirmProps = { title: string; text: string; yes: string; onYes: () => void }

export const Confirm = forwardRef<HTMLDialogElement, ConfirmProps>(function Confirm({ title, text, yes, onYes }, ref) {
  return (
    <dialog ref={ref} className={styles.confirm} aria-label={title}>
      <h2>{title}</h2>
      <p>{text}</p>
      <form method="dialog">
        <button className={cx(styles.button, styles.secondary)}>بی‌خیال</button>
        <button className={cx(styles.button, styles.dangerSolid)} onClick={onYes}>{yes}</button>
      </form>
    </dialog>
  )
})

/** Warns before the tab closes on unsaved changes. */
export function useUnsaved(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])
}
