import type { Message } from '@/lib/api-client'

export type ThreadSummary = {
  id: number
  last: Message
  waiting: boolean
  seen: boolean
  archived: boolean
  blocked: boolean
}
export type ThreadPage = { threads: ThreadSummary[]; next_before: number | null }
export type Thread = { id: number; messages: Message[]; seen: boolean; archived: boolean; blocked: boolean }

export type Telegram = {
  configured: boolean
  needs_token: boolean
  bot_username: string | null
  chat_name: string | null
  connected: boolean
  enabled: boolean
  include_text: boolean
}

export type Overview = {
  waiting: number
  this_week: number
  total: number
  next: ThreadSummary[]
  telegram: Telegram
  projects: number
  projects_synced_at: string | null
}

export type Studio = {
  projects: { name: string; description: string; stars: number; url: string | null }[]
  synced_at: string | null
  syncing: boolean
  failed: boolean
  bio: string
}

export type Device = { id: number; name: string; last_used_at: string; current: boolean }
