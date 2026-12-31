import type { Metadata } from 'next'
import NotesLayout from '@/components/admin/notes/NotesLayout'

export const metadata: Metadata = { title: 'یادداشت‌ها' }

export default function Layout({ children }: { children: React.ReactNode }) {
  return <NotesLayout>{children}</NotesLayout>
}
