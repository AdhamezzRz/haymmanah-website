import { draftMode } from 'next/headers'
import { redirect } from 'next/navigation'
import { getCurrentUser } from '@/portal/auth'
import { getDoc } from '@/portal/studio/docs'
import { docPath } from '@/portal/studio/shared'

export const dynamic = 'force-dynamic'

/**
 * GET ?id=<doc>  → turn on draft mode (team only) and open that document's page.
 * GET ?path=/    → same, for any site page (home, /work …).
 * GET ?exit=1&to=/work/x → back to the published site.
 */
export async function GET(req: Request) {
  const url = new URL(req.url)
  const dm = await draftMode()
  const safe = (p: string | null) => (p && /^\/(?!\/)[\w\-./%]*$/.test(p) ? p : '/')
  if (url.searchParams.get('exit')) {
    dm.disable()
    redirect(safe(url.searchParams.get('to')))
  }
  const user = await getCurrentUser()
  if (!user) redirect('/portal/login')
  dm.enable()
  const id = url.searchParams.get('id')
  if (id) {
    const d = await getDoc(id)
    if (d) redirect(docPath(d.kind, d.draft.slug))
  }
  redirect(safe(url.searchParams.get('path')))
}
