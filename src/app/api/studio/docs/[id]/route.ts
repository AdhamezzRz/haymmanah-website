import { json, fail, readBody } from '@/portal/api'
import { logActivity, store } from '@/portal/store'
import { studioUser, isStaff } from '@/portal/studio/http'
import { DOCS, getDoc, saveDoc, addRevision, listRevisions, removeRevisions, slugOwner } from '@/portal/studio/docs'
import { listMedia } from '@/portal/studio/media'
import { sanitize } from '@/portal/studio/validate'
import { checkDoc } from '@/portal/studio/seo'
import { docStatus, docTitle, docPath, changedFields, type SiteDoc, type InsightData, type WorkData, type DocData } from '@/portal/studio/shared'

export const dynamic = 'force-dynamic'

type Ctx = { params: Promise<{ id: string }> }

async function view(d: SiteDoc) {
  const revisions = (await listRevisions(d.id)).map(r => ({ id: r.id, at: r.at, by: r.by, note: r.note, title: docTitle(d.kind, r.data) }))
  return {
    doc: d,
    status: docStatus(d),
    changes: changedFields(d.kind, d.live, d.draft),
    revisions,
  }
}

export async function GET(_req: Request, { params }: Ctx) {
  const auth = await studioUser()
  if ('response' in auth) return auth.response
  const d = await getDoc((await params).id)
  if (!d) return fail('غير موجود', 404)
  return json(await view(d))
}

/** Autosave of the working draft. `base` is the editedAt the editor last saw (optimistic lock). */
export async function PATCH(req: Request, { params }: Ctx) {
  const auth = await studioUser()
  if ('response' in auth) return auth.response
  const { user } = auth
  const id = (await params).id
  const d = await getDoc(id)
  if (!d) return fail('غير موجود', 404)
  const body = await readBody(req)
  const base = typeof body.base === 'string' ? body.base : null
  const current = d.editedAt ?? d.updatedAt
  if (base && base !== current && d.editedBy && d.editedBy !== user.name) {
    return fail(`عدّل ${d.editedBy} هذه المسودة للتو — حدّث الصفحة لترى آخر نسخة`, 409, { editedBy: d.editedBy })
  }
  const draft = sanitize(d.kind, body.draft)
  const editedAt = new Date().toISOString()
  await saveDoc(id, { draft, editedAt, editedBy: user.name })
  return json({ editedAt, status: docStatus({ ...d, draft }), changes: changedFields(d.kind, d.live, draft) })
}

function cleanForLive(d: SiteDoc, data: DocData): DocData {
  if (d.kind !== 'insight') return data
  const i = data as InsightData
  return { ...i, faqs: (i.faqs ?? []).filter(f => f.q && f.a), updatedAt: new Date().toISOString() }
}

async function publishProblems(d: SiteDoc): Promise<string[]> {
  const media = new Map((await listMedia()).map(m => [m.src, m]))
  const report = checkDoc(d.kind, d.draft, media)
  const out = report.errors.map(e => e.label)
  const owner = await slugOwner(d.kind, d.draft.slug, d.id)
  if (owner) out.push(`الرابط «${d.draft.slug}» مستخدم في «${docTitle(owner.kind, owner.draft)}»`)
  return out
}

export async function POST(req: Request, { params }: Ctx) {
  const auth = await studioUser()
  if ('response' in auth) return auth.response
  const { user } = auth
  const id = (await params).id
  const d = await getDoc(id)
  if (!d) return fail('غير موجود', 404)
  const body = await readBody(req)
  const action = String(body.action ?? '')
  const title = docTitle(d.kind, d.draft)
  const now = new Date().toISOString()
  const staffOnly = ['publish', 'schedule', 'unschedule', 'unpublish', 'unhide']
  if (staffOnly.includes(action) && !isStaff(user)) return fail('النشر والجدولة للمشرفين — أرسلها للمراجعة', 403)
  const log = (summary: string) => logActivity({ userId: user.id, userName: user.name, module: 'studio', recordId: id, recordTitle: title, action: 'update', summary })

  switch (action) {
    case 'publish': {
      const problems = await publishProblems(d)
      if (problems.length) return fail('لا يمكن النشر قبل إصلاح: ' + problems.join('، '), 422, { problems })
      const live = cleanForLive(d, d.draft)
      const oldSlugs = d.live && d.live.slug !== live.slug ? [...new Set([...(d.oldSlugs ?? []), d.live.slug])].filter(s => s !== live.slug) : d.oldSlugs
      const firstTime = !d.live
      const next = await saveDoc(id, { live, draft: live, slug: live.slug, oldSlugs, hidden: false, scheduled: null, reviewRequested: null, publishedAt: now, publishedBy: user.name })
      await addRevision(id, user.name, firstTime ? 'أول نشر' : 'نشر تعديلات', live)
      await log(firstTime ? 'نشر على الموقع' : 'نشر تعديلات على الموقع')
      return json({ ...(await view(next!)), path: docPath(d.kind, live.slug), firstTime })
    }
    case 'schedule': {
      const at = Date.parse(String(body.at ?? ''))
      if (!Number.isFinite(at) || at < Date.now() + 60_000) return fail('اختر موعداً بعد دقيقة على الأقل من الآن')
      const problems = await publishProblems(d)
      if (problems.length) return fail('لا يمكن الجدولة قبل إصلاح: ' + problems.join('، '), 422, { problems })
      const next = await saveDoc(id, { scheduled: { at: new Date(at).toISOString(), data: cleanForLive(d, d.draft), by: user.name }, reviewRequested: null })
      await log(`جدولة النشر في ${new Date(at).toISOString()}`)
      return json(await view(next!))
    }
    case 'unschedule': {
      const next = await saveDoc(id, { scheduled: null })
      await log('ألغى الجدولة')
      return json(await view(next!))
    }
    case 'unpublish': {
      if (!d.live) return fail('ليست منشورة أصلاً')
      const next = await saveDoc(id, { hidden: true, scheduled: null })
      await log('سحب من الموقع')
      return json(await view(next!))
    }
    case 'unhide': {
      if (!d.live) return fail('انشرها أولاً')
      const next = await saveDoc(id, { hidden: false })
      await log('أعاد إظهارها على الموقع')
      return json(await view(next!))
    }
    case 'discard': {
      if (!d.live) return fail('لا توجد نسخة منشورة للرجوع إليها')
      await addRevision(id, user.name, 'مسودة قبل التراجع', d.draft)
      const next = await saveDoc(id, { draft: d.live, editedAt: now, editedBy: user.name, reviewRequested: null })
      await log('تراجع عن التعديلات غير المنشورة')
      return json(await view(next!))
    }
    case 'restore': {
      const rev = (await listRevisions(id)).find(r => r.id === String(body.revId))
      if (!rev) return fail('النسخة غير موجودة', 404)
      await addRevision(id, user.name, 'مسودة قبل الاسترجاع', d.draft)
      const draft = { ...rev.data, slug: d.draft.slug } as DocData
      const next = await saveDoc(id, { draft, editedAt: now, editedBy: user.name })
      await log('استرجع نسخة سابقة كمسودة')
      return json(await view(next!))
    }
    case 'review': {
      const next = await saveDoc(id, { reviewRequested: { by: user.name, at: now } })
      await log('أرسلها للمراجعة')
      return json(await view(next!))
    }
    case 'cancel-review': {
      const next = await saveDoc(id, { reviewRequested: null })
      return json(await view(next!))
    }
    case 'duplicate': {
      if (d.kind === 'page') return fail('صفحات الموقع الثابتة لا تُنسخ')
      let slug = `${d.draft.slug}-copy`
      for (let n = 2; await slugOwner(d.kind, slug); n++) slug = `${d.draft.slug}-copy-${n}`
      const draft = { ...d.draft, slug } as DocData
      if (d.kind === 'work') (draft as WorkData).client = `${(draft as WorkData).client} (نسخة)`
      else (draft as InsightData).title = `${(draft as InsightData).title} (نسخة)`
      const rec = await store.insert(DOCS, { kind: d.kind, slug, order: d.order + 1, draft, live: null, editedAt: now, editedBy: user.name })
      await log('أنشأ نسخة')
      return json({ id: rec.id })
    }
    default:
      return fail('إجراء غير معروف')
  }
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const auth = await studioUser({ staff: true })
  if ('response' in auth) return auth.response
  const { user } = auth
  const id = (await params).id
  const d = await getDoc(id)
  if (!d) return fail('غير موجود', 404)
  if (d.kind === 'page') return fail('صفحات الموقع الثابتة لا تُحذف — يمكنك إخفاؤها', 400)
  await store.remove(DOCS, id)
  await removeRevisions(id)
  await logActivity({ userId: user.id, userName: user.name, module: 'studio', recordId: id, recordTitle: docTitle(d.kind, d.draft), action: 'delete', summary: d.live ? 'حذف من الموقع نهائياً' : 'حذف مسودة' })
  return json({ ok: true })
}
