import { json, fail } from '@/portal/api'
import { accountReport } from '@/portal/ads/service'
import { staff, rangeParam } from '../../_guard'

export const dynamic = 'force-dynamic'

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await staff()
  if ('response' in auth) return auth.response
  const { id } = await params
  try {
    const report = await accountReport(id, rangeParam(req), new URL(req.url).searchParams.get('fresh') === '1')
    if (!report) return fail('الحساب غير موجود', 404)
    return json(report)
  } catch (e) {
    return fail((e as Error).message, 502)
  }
}
