import { redirect } from 'next/navigation'
import { getCurrentUser } from '@/portal/auth'
import { metaConnection } from '@/portal/ads/service'
import { AdsPortfolio } from '@/components/portal/ads/AdsPortfolio'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'أداء الإعلانات' }

export default async function AdsPage() {
  const user = await getCurrentUser()
  if (!user) redirect('/portal/login')
  if (user.role === 'member') redirect('/portal')
  const conn = await metaConnection()
  return <AdsPortfolio isAdmin={user.role === 'admin'} connected={conn.connected} connectionName={conn.userName} />
}
