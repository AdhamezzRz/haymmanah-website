import { redirect } from 'next/navigation'
import { getCurrentUser } from '@/portal/auth'
import { store, recentActivity } from '@/portal/store'
import { ensureSeeded, listDocs } from '@/portal/studio/docs'
import { listMedia, mediaUsage } from '@/portal/studio/media'
import { summarize } from '@/portal/studio/summary'
import { StudioHome } from '@/components/portal/studio/StudioHome'
import type { WorkData } from '@/portal/studio/shared'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'استوديو الموقع' }

export default async function StudioPage() {
  const user = await getCurrentUser()
  if (!user) redirect('/portal/login')
  await ensureSeeded()
  const [docs, media, usage, productions, activity, inq] = await Promise.all([listDocs(), listMedia(), mediaUsage(), store.list('productions'), recentActivity(200), store.list('inquiries')])
  const bySrc = new Map(media.map(m => [m.src, m]))
  const rows = docs.map(d => summarize(d, bySrc))

  // Things on the live site that need a human.
  const issues: { key: string; level: 'error' | 'warn'; text: string; href: string; count?: number }[] = []
  for (const d of docs) {
    if (d.kind !== 'work' || !d.live || d.hidden) continue
    const w = d.live as WorkData
    const amb = w.ambientReel ? bySrc.get(w.ambientReel.video) : undefined
    if (amb?.people || (w.moreVideos ?? []).some(v => !v.withSound && bySrc.get(v.video)?.people)) {
      issues.push({ key: `people-${d.id}`, level: 'error', text: `«${w.client}»: فيديو فيه أشخاص يعمل تلقائياً بلا صوت`, href: `/portal/studio/edit/${d.id}` })
    }
  }
  const noAlt = media.filter(m => m.kind === 'image' && !m.alt && usage.has(m.src)).length
  if (noAlt) issues.push({ key: 'alt', level: 'warn', text: 'صور منشورة بلا وصف (Alt) — تضعف ظهورها في بحث الصور', href: '/portal/studio/media', count: noAlt })
  const weak = rows.filter(r => r.kind === 'insight' && r.livePath && r.score < 60)
  if (weak.length) issues.push({ key: 'seo', level: 'warn', text: 'مقالات منشورة بجاهزية سيو أقل من ٦٠٪', href: '/portal/studio/insights', count: weak.length })
  const thin = rows.filter(r => r.kind === 'work' && r.livePath && r.score < 60)
  if (thin.length) issues.push({ key: 'thin', level: 'warn', text: 'دراسات حالة منشورة ينقصها محتوى (صور، قصة، فيديو)', href: '/portal/studio/work', count: thin.length })
  const stale = rows.filter(r => (r.status === 'draft' || r.status === 'changes') && Date.now() - Date.parse(r.editedAt) > 14 * 864e5)
  if (stale.length) issues.push({ key: 'stale', level: 'warn', text: 'مسودات لم يلمسها أحد منذ أسبوعين', href: '/portal/studio/work', count: stale.length })
  for (const d of docs) {
    if (d.kind !== 'page' || !d.live || d.hidden) continue
    const wall = (d.live as { wall?: { video: string }[] }).wall ?? []
    if (wall.some(v => bySrc.get(v.video)?.people)) issues.push({ key: `page-people-${d.id}`, level: 'error', text: 'صفحة الإنتاج: لقطة فيها أشخاص تعمل تلقائياً في الواجهة', href: `/portal/studio/edit/${d.id}` })
  }
  const lateProposals = inq.filter(q => q.status === 'consultation' && q.proposalDue && Date.parse(String(q.proposalDue)) < Date.now()).length
  const unusedUploads = media.filter(m => m.source === 'upload' && !usage.has(m.src) && Date.now() - Date.parse(m.createdAt) > 30 * 864e5).length
  if (unusedUploads) issues.push({ key: 'unused', level: 'warn', text: 'ملفات مرفوعة منذ شهر ولم تُستخدم في أي صفحة', href: '/portal/studio/media', count: unusedUploads })

  const prod = productions.map(p => ({ id: p.id, title: String(p.title ?? ''), status: String(p.status ?? 'brief'), shootDate: p.shootDate ? String(p.shootDate) : null, type: String(p.type ?? '') }))
  const feed = activity.filter(a => a.module === 'studio').slice(0, 8)

  return (
    <StudioHome
      user={{ name: user.name, staff: user.role !== 'member' }}
      docs={rows}
      media={{ images: media.filter(m => m.kind === 'image').length, videos: media.filter(m => m.kind === 'video').length, bytes: media.reduce((n, m) => n + (m.source === 'upload' ? m.bytes ?? 0 : 0), 0) }}
      issues={issues}
      productions={prod}
      activity={feed}
      inquiries={{ total: inq.length, fresh: inq.filter(q => q.status === 'new').length, late: lateProposals }}
    />
  )
}
