import { redirect } from 'next/navigation'
import { getCurrentUser } from '@/portal/auth'
import { MediaLibrary } from '@/components/portal/studio/MediaLibrary'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'مكتبة الوسائط · استوديو الموقع' }

export default async function MediaPage() {
  const user = await getCurrentUser()
  if (!user) redirect('/portal/login')
  return <MediaLibrary canDelete={user.role !== 'member'} />
}
