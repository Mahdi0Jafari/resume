import { notFound } from 'next/navigation'
import Thread from '@/components/admin/notes/Thread'

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!/^\d{1,9}$/.test(id)) notFound()
  return <Thread key={id} id={Number(id)} />
}
