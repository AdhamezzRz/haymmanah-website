import { json, fail, readBody } from '@/portal/api'
import { logActivity } from '@/portal/store'
import { linkAccounts } from '@/portal/ads/service'
import { staff } from '../_guard'

export const dynamic = 'force-dynamic'

export async function POST(req: Request) {
  const auth = await staff()
  if ('response' in auth) return auth.response
  const { items } = await readBody(req)
  if (!Array.isArray(items) || items.length === 0) return fail('اختر حساباً واحداً على الأقل', 422)
  const clean = items.slice(0, 200).map(i => {
    const o = (i ?? {}) as Record<string, unknown>
    return { externalId: String(o.externalId ?? ''), name: String(o.name ?? '').slice(0, 160), client: o.client ? String(o.client) : null }
  })
  const n = await linkAccounts(clean, auth.user.id)
  await logActivity({ userId: auth.user.id, userName: auth.user.name, module: 'adaccounts', recordId: '', recordTitle: 'الحسابات الإعلانية', action: 'update', summary: `ربط ${n} حساب إعلاني بالنظام` })
  return json({ ok: true, linked: n })
}
