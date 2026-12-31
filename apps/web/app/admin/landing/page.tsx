import type { Metadata } from 'next'
import LandingEditor from '@/components/admin/LandingEditor'

export const metadata: Metadata = { title: 'صفحه‌ی اول' }

export default function Page() {
  return <LandingEditor />
}
