import { json, fail, readBody } from '@/portal/api'
import { logActivity, store } from '@/portal/store'
import { studioUser, isStaff } from '@/portal/studio/http'
import { MEDIA, mediaUsage, deleteMediaFiles } from '@/portal/studio/media'
import { enrichPatch } from '@/portal/studio/mediaPatch'
import type { MediaItem } from '@/portal/studio/shared'

export const dynamic = 'force-dynamic'
type Ctx = { params: Promise<{ id: string }> }

export async function PATCH(req: Request, { params }: Ctx) {
  const auth = await studioUser()
  if ('response' in auth) return auth.response
  const id = (await params).id
  const cur = (await store.get(MEDIA, id)) as unknown as MediaItem | undefined
  if (!cur) return fail('غير موجود', 404)
  const body = await readBody(req)
  const patch = enrichPatch(body, true)
  // Technical facts are filled once (by the browser that first displays the file), never overwritten.
  for (const k of ['w', 'h', 'duration', 'origBytes', 'color', 'lqip'] as const) if (cur[k] !== undefined && k !== 'color') delete patch[k]
  if (cur.color && body.recolor !== true) delete patch.color
  const next = await store.update(MEDIA, id, patch)
  return json({ item: next })
}

export async function DELETE(req: Request, { params }: Ctx) {
  const auth = await studioUser()
  if ('response' in auth) return auth.response
  const { user } = auth
  const id = (await params).id
  const cur = (await store.get(MEDIA, id)) as unknown as MediaItem | undefined
  if (!cur) return fail('غير موجود', 404)
  if (cur.source === 'site') return fail('هذا الملف جزء من الموقع الأصلي ولا يُحذف من هنا')
  if (!isStaff(user) && cur.uploadedBy !== user.name) return fail('تحذف ملفاتك فقط — اطلب من مشرف', 403)
  const usage = [...((await mediaUsage()).get(cur.src) ?? []), ...(cur.poster ? (await mediaUsage()).get(cur.poster) ?? [] : [])]
  if (usage.length) return fail(`مستخدم في: ${[...new Set(usage.map(u => u.title))].join('، ')} — أزله من هناك أولاً`, 409, { usage })
  await store.remove(MEDIA, id)
  await deleteMediaFiles(cur)
  await logActivity({ userId: user.id, userName: user.name, module: 'studio', recordId: id, recordTitle: cur.name, action: 'delete', summary: 'حذف ملف وسائط' })
  return json({ ok: true })
}
