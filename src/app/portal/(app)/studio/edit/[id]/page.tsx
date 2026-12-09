import { notFound, redirect } from 'next/navigation'
import { getCurrentUser } from '@/portal/auth'
import { getDoc, listDocs, listRevisions } from '@/portal/studio/docs'
import { Editor } from '@/components/portal/studio/Editor'
import { docStatus, docTitle, changedFields, type InsightData } from '@/portal/studio/shared'

export const dynamic = 'force-dynamic'

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const d = await getDoc((await params).id)
  return { title: d ? `${docTitle(d.kind, d.draft)} · تحرير` : 'تحرير' }
}

export default async function EditPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser()
  if (!user) redirect('/portal/login')
  const d = await getDoc((await params).id)
  if (!d) notFound()
  const [revs, insights] = await Promise.all([listRevisions(d.id), d.kind === 'insight' ? listDocs('insight') : Promise.resolve([])])
  const topics = [...new Set(insights.map(i => (i.draft as InsightData).topic).filter(Boolean))]
  return (
    <Editor
      staff={user.role !== 'member'}
      topics={topics}
      initial={{
        doc: d,
        status: docStatus(d),
        changes: changedFields(d.kind, d.live, d.draft),
        revisions: revs.map(r => ({ id: r.id, at: r.at, by: r.by, note: r.note, title: docTitle(d.kind, r.data) })),
      }}
    />
  )
}
