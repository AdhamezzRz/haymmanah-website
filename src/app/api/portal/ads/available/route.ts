import { json, fail } from '@/portal/api'
import { store } from '@/portal/store'
import { availableMetaAccounts } from '@/portal/ads/service'
import { staff } from '../_guard'

export const dynamic = 'force-dynamic'

/** Ad accounts the Meta token can see, flagged with whether we already track them. */
export async function GET() {
  const auth = await staff()
  if ('response' in auth) return auth.response
  try {
    const tracked = new Map((await store.list('adaccounts')).map(r => [String(r.externalId), r]))
    const accounts = (await availableMetaAccounts()).map(a => {
      const t = tracked.get(a.externalId)
      return { ...a, trackedId: t?.id ?? null, client: t?.client ? String(t.client) : null }
    })
    return json({ accounts })
  } catch (e) {
    return fail((e as Error).message, 502)
  }
}
