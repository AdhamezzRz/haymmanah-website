import { json, fail, readBody } from '@/portal/api'
import { logActivity } from '@/portal/store'
import { connectMeta, disconnectMeta, metaConnection } from '@/portal/ads/service'
import { staff } from '../_guard'

export const dynamic = 'force-dynamic'

export async function GET() {
  const auth = await staff()
  if ('response' in auth) return auth.response
  return json(await metaConnection())
}

/** Save a Meta system-user token (validated against Meta first). Admin only. */
export async function POST(req: Request) {
  const auth = await staff(true)
  if ('response' in auth) return auth.response
  const { token } = await readBody(req)
  if (typeof token !== 'string' || !token.trim()) return fail('ألصق مفتاح الوصول أولاً', 422)
  try {
    const r = await connectMeta(token, auth.user.name)
    await logActivity({ userId: auth.user.id, userName: auth.user.name, module: 'settings', recordId: 'meta', recordTitle: 'ربط Meta', action: 'update', summary: `ربط حساب Meta (${r.userName}) — ${r.accounts.length} حساب إعلاني متاح` })
    return json({ ok: true, userName: r.userName, accounts: r.accounts })
  } catch (e) {
    return fail((e as Error).message, 422)
  }
}

export async function DELETE() {
  const auth = await staff(true)
  if ('response' in auth) return auth.response
  await disconnectMeta()
  await logActivity({ userId: auth.user.id, userName: auth.user.name, module: 'settings', recordId: 'meta', recordTitle: 'ربط Meta', action: 'update', summary: 'فصل ربط Meta' })
  return json({ ok: true })
}
