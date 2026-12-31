import type { Metadata } from 'next'
import Studio from '@/components/admin/Studio'

export const metadata: Metadata = { title: 'استودیو' }

export default function Page() {
  return <Studio />
}
