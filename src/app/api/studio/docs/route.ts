import { json, fail, readBody } from '@/portal/api'
import { logActivity, store } from '@/portal/store'
import { studioUser, isStaff } from '@/portal/studio/http'
import { DOCS, ensureSeeded, listDocs, slugOwner, emptyDraft } from '@/portal/studio/docs'
import { listMedia } from '@/portal/studio/media'
import { summarize } from '@/portal/studio/summary'
import { slugify, type DocKind } from '@/portal/studio/shared'

export const dynamic = 'force-dynamic'

export async function GET(req: Request) {
  const auth = await studioUser()
  if ('response' in auth) return auth.response
  await ensureSeeded()
  const kind = new URL(req.url).searchParams.get('kind') as DocKind | null
  const [docs, media] = await Promise.all([listDocs(kind ?? undefined), listMedia()])
  const map = new Map(media.map(m => [m.src, m]))
  return json({ docs: docs.map(d => summarize(d, map)) })
}

export async function POST(req: Request) {
  const auth = await studioUser()
  if ('response' in auth) return auth.response
  const { user } = auth
  const body = await readBody(req)
  await ensureSeeded()

  if (body.op === 'reorder') {
    if (!isStaff(user)) return fail('ترتيب الموقع للمشرفين فقط', 403)
    const ids = Array.isArray(body.ids) ? body.ids.map(String) : []
    const docs = await listDocs()
    for (const [i, id] of ids.entries()) {
      const d = docs.find(x => x.id === id)
      if (d && d.order !== (i + 1) * 10) await store.update(DOCS, id, { order: (i + 1) * 10 })
    }
    await logActivity({ userId: user.id, userName: user.name, module: 'studio', recordId: '-', recordTitle: 'ترتيب الموقع', action: 'update', summary: 'أعاد ترتيب المحتوى' })
    return json({ ok: true })
  }

  const kind: DocKind = body.kind === 'insight' ? 'insight' : 'work'
  const title = String(body.title ?? '').trim().slice(0, 140)
  if (!title) return fail(kind === 'work' ? 'اكتب اسم العميل' : 'اكتب عنوان المقال')
  let base = slugify(String(body.slug ?? '') || title) || (kind === 'work' ? 'case' : 'article')
  if (base.length < 3) base = `${kind === 'work' ? 'case' : 'article'}-${base}`
  let slug = base
  for (let n = 2; await slugOwner(kind, slug); n++) slug = `${base}-${n}`
  const docs = await listDocs(kind)
  const order = (docs.length ? Math.min(...docs.map(d => d.order ?? 0)) : 10) - 10
  const now = new Date().toISOString()
  const rec = await store.insert(DOCS, { kind, slug, order, draft: emptyDraft(kind, title, slug), live: null, editedAt: now, editedBy: user.name })
  await logActivity({ userId: user.id, userName: user.name, module: 'studio', recordId: rec.id, recordTitle: title, action: 'create', summary: kind === 'work' ? 'دراسة حالة جديدة' : 'مقال جديد' })
  return json({ id: rec.id })
}
