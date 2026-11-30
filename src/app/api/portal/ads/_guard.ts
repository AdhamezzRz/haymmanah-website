import { requireUser, fail } from '@/portal/api'
import { isRangeKey } from '@/portal/ads/range'
import type { RangeKey } from '@/portal/ads/types'
import type { PortalUser } from '@/portal/auth'
import type { NextResponse } from 'next/server'

/** Ads numbers are commercial data: admins and managers only. */
export async function staff(adminOnly = false): Promise<{ user: PortalUser } | { response: NextResponse }> {
  const auth = await requireUser()
  if ('response' in auth) return auth
  const ok = adminOnly ? auth.user.role === 'admin' : auth.user.role === 'admin' || auth.user.role === 'manager'
  if (!ok) return { response: fail(adminOnly ? 'هذا الإجراء لمدير النظام فقط' : 'لا تملك صلاحية عرض أداء الإعلانات', 403) }
  return auth
}

export function rangeParam(req: Request): RangeKey {
  const r = new URL(req.url).searchParams.get('range')
  return isRangeKey(r) ? r : '30d'
}
