/** Auth + response helpers for the website studio API (server only). */
import { requireUser, fail } from '../api'
import type { PortalUser } from '../auth'

export const isStaff = (u: PortalUser) => u.role === 'admin' || u.role === 'manager'

export async function studioUser(opts: { staff?: boolean } = {}) {
  const r = await requireUser()
  if ('response' in r) return r
  if (opts.staff && !isStaff(r.user)) return { response: fail('هذا الإجراء للمشرفين فقط — أرسلها للمراجعة بدلاً من ذلك', 403) }
  return r
}
