import { json } from '@/portal/api'
import { store } from '@/portal/store'
import { seedAdsDemo, clearAdsCache } from '@/portal/ads/service'
import { staff } from '../_guard'

export const dynamic = 'force-dynamic'

export async function POST() {
  const auth = await staff()
  if ('response' in auth) return auth.response
  return json({ ok: true, added: await seedAdsDemo(auth.user.id) })
}

export async function DELETE() {
  const auth = await staff()
  if ('response' in auth) return auth.response
  let n = 0
  for (const r of await store.list('adaccounts')) if (r.demo === true) { await store.remove('adaccounts', r.id); n++ }
  clearAdsCache()
  return json({ ok: true, removed: n })
}
