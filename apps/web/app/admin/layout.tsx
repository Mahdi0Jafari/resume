import type { Metadata, Viewport } from 'next'
import AdminShell from '@/components/admin/AdminShell'

export const metadata: Metadata = {
  title: { template: '%s · پنل', default: 'پنل' },
  description: null,
  robots: { index: false, follow: false },
  alternates: { canonical: null },
}

export const viewport: Viewport = {
  themeColor: '#f8f3ea',
  // Keep the reply box above Android's keyboard.
  interactiveWidget: 'resizes-content',
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <AdminShell>{children}</AdminShell>
}
