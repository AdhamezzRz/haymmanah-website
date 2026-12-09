import { redirect } from 'next/navigation'
import { getCurrentUser } from '@/portal/auth'
import { ensureSeeded, listDocs } from '@/portal/studio/docs'
import { listMedia } from '@/portal/studio/media'
import { summarize } from '@/portal/studio/summary'
import { DocList } from '@/components/portal/studio/DocList'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'المقالات · استوديو الموقع' }

export default async function Page() {
  const user = await getCurrentUser()
  if (!user) redirect('/portal/login')
  await ensureSeeded()
  const [docs, media] = await Promise.all([listDocs('insight'), listMedia()])
  const bySrc = new Map(media.map(m => [m.src, m]))
  return <DocList kind="insight" initial={docs.map(d => summarize(d, bySrc))} staff={user.role !== 'member'} />
}
