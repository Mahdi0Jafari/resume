import type { Metadata } from 'next'
import Overview from '@/components/admin/Overview'

export const metadata: Metadata = { title: { absolute: 'نمای کلی · پنل' } }

export default function Page() {
  return <Overview />
}
