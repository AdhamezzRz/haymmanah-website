import { NextResponse } from 'next/server'
import { getSiteWork, getSiteInsights } from '@/lib/site-content'

export const dynamic = 'force-dynamic'

/** Public search index for the site's ⌘K search: published case studies and articles. */
export async function GET() {
  const [work, insights] = await Promise.all([getSiteWork(), getSiteInsights()])
  const results = [
    ...work.map(c => ({ href: `/work/${c.slug}`, title: c.client, sub: `${c.sector} — ${c.tagline}`, kind: 'أعمالنا' })),
    ...insights.map(a => ({ href: `/insights/${a.slug}`, title: a.title, sub: a.topic, kind: 'المقالات' })),
  ]
  return NextResponse.json({ results }, { headers: { 'Cache-Control': 'private, max-age=60' } })
}
