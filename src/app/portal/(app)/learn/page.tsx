import { redirect } from 'next/navigation'
import { getCurrentUser } from '@/portal/auth'
import { LearnHub } from '@/components/portal/learn/LearnHub'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'مركز التعلّم' }

export default async function LearnPage() {
  const user = await getCurrentUser()
  if (!user) redirect('/portal/login')
  return <LearnHub role={user.role} />
}
