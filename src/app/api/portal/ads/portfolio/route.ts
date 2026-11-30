import { json, fail } from '@/portal/api'
import { portfolio } from '@/portal/ads/service'
import { staff, rangeParam } from '../_guard'

export const dynamic = 'force-dynamic'

export async function GET(req: Request) {
  const auth = await staff()
  if ('response' in auth) return auth.response
  const url = new URL(req.url)
  try {
    return json(await portfolio(rangeParam(req), { clientId: url.searchParams.get('client') ?? undefined, fresh: url.searchParams.get('fresh') === '1' }))
  } catch (e) {
    return fail((e as Error).message, 502)
  }
}
