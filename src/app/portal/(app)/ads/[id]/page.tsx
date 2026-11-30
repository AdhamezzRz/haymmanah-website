import { notFound, redirect } from 'next/navigation'
import { getCurrentUser } from '@/portal/auth'
import { store } from '@/portal/store'
import { AdsAccount } from '@/components/portal/ads/AdsAccount'

export const dynamic = 'force-dynamic'

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const rec = await store.get('adaccounts', id)
  return { title: rec ? `${String(rec.name)} — أداء الإعلانات` : 'أداء الإعلانات' }
}

export default async function AdsAccountPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser()
  if (!user) redirect('/portal/login')
  if (user.role === 'member') redirect('/portal')
  const { id } = await params
  if (!(await store.get('adaccounts', id))) notFound()
  return <AdsAccount id={id} />
}
