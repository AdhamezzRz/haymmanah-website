import { redirect } from 'next/navigation'
import { getCurrentUser } from '@/portal/auth'
import { metaConnection } from '@/portal/ads/service'
import { MetaConnect } from '@/components/portal/ads/MetaConnect'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'ربط Meta Business' }

export default async function MetaConnectPage() {
  const user = await getCurrentUser()
  if (!user) redirect('/portal/login')
  if (user.role !== 'admin') redirect('/portal/ads')
  return <MetaConnect initial={await metaConnection()} />
}
