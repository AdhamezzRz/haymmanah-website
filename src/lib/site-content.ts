/**
 * The public site's single source for case studies and articles (server only).
 *
 * Reads what the team published from the portal's website studio
 * (`src/portal/studio`), joins alt text and crop focus from the media
 * library, and falls back to the hard-coded seed in `work.ts` / `insights.ts`
 * for anything the studio has never imported — so the site renders the same
 * content even with an empty or unreachable data folder (Vercel, first boot).
 *
 * In draft mode (turned on from the studio's live preview) every document is
 * read from its working draft instead, including ones that were never published.
 */
import { draftMode } from 'next/headers'
import { work as seedWork, type CaseStudy } from './work'
import { insights as seedInsights, type Insight } from './insights'
import { store } from '@/portal/store'
import { DOCS, materialize, seededKeys, stripWork } from '@/portal/studio/docs'
import { MEDIA } from '@/portal/studio/media'
import type { InsightData, MediaItem, SiteDoc, WorkData } from '@/portal/studio/shared'
import { productionSeed, type ProductionPage } from './production'

export async function isPreview(): Promise<boolean> {
  try { return (await draftMode()).isEnabled } catch { return false }
}

interface Loaded<T> { items: T[]; redirects: Map<string, string> }

async function load(kind: 'work' | 'insight', preview: boolean): Promise<Loaded<WorkData | InsightData>> {
  let docs: SiteDoc[] = []
  let seeded = new Set<string>()
  // Builds happen on a laptop, not the server: never bake that machine's data into the output.
  if (process.env.NEXT_PHASE !== 'phase-production-build') try {
    docs = ((await store.list(DOCS)) as unknown as SiteDoc[]).filter(d => d.kind === kind).map(materialize)
    seeded = await seededKeys()
  } catch {
    docs = []
  }
  const items: (WorkData | InsightData)[] = []
  const redirects = new Map<string, string>()
  const slugs = new Set<string>()
  for (const d of docs.sort((a, b) => (a.order ?? 0) - (b.order ?? 0))) {
    const data = preview ? d.draft : !d.hidden ? d.live : null
    if (!data || slugs.has(data.slug)) continue
    slugs.add(data.slug)
    items.push(data as WorkData | InsightData)
    for (const old of d.oldSlugs ?? []) redirects.set(old, data.slug)
    if (preview && d.live && d.live.slug !== data.slug) redirects.set(d.live.slug, data.slug)
  }
  const seed = kind === 'work' ? seedWork.map(stripWork) : (seedInsights as InsightData[])
  for (const s of seed) {
    if (seeded.has(`${kind}:${s.slug}`) || slugs.has(s.slug) || redirects.has(s.slug)) continue
    slugs.add(s.slug)
    items.push(s)
  }
  return { items, redirects }
}

async function mediaIndex(): Promise<Map<string, MediaItem>> {
  if (process.env.NEXT_PHASE === 'phase-production-build') return new Map()
  try {
    return new Map(((await store.list(MEDIA)) as unknown as MediaItem[]).map(m => [m.src, m]))
  } catch {
    return new Map()
  }
}

function finishWork(items: WorkData[], media: Map<string, MediaItem>): CaseStudy[] {
  return items.map((w, i) => {
    const focal: Record<string, string> = {}
    const alts: Record<string, string> = {}
    for (const src of [...(w.media ?? []), w.logo?.src].filter(Boolean) as string[]) {
      const m = media.get(src)
      if (m?.focal) focal[src] = `${Math.round(m.focal.x)}% ${Math.round(m.focal.y)}%`
      if (m?.alt) alts[src] = m.alt
    }
    return { ...w, nextSlug: items[(i + 1) % items.length].slug, focal, alts }
  })
}

export async function getSiteWork(): Promise<CaseStudy[]> {
  const preview = await isPreview()
  const [{ items }, media] = await Promise.all([load('work', preview), mediaIndex()])
  return finishWork(items as WorkData[], media)
}

/** A case study by slug, or `{ redirect }` when the slug was renamed. */
export async function getSiteCase(slug: string): Promise<{ item?: CaseStudy; all: CaseStudy[]; redirect?: string }> {
  const preview = await isPreview()
  const [{ items, redirects }, media] = await Promise.all([load('work', preview), mediaIndex()])
  const all = finishWork(items as WorkData[], media)
  const item = all.find(c => c.slug === slug)
  return { item, all, redirect: item ? undefined : redirects.get(slug) }
}

export async function getSiteInsights(): Promise<Insight[]> {
  const preview = await isPreview()
  return (await load('insight', preview)).items as Insight[]
}

export async function getSiteInsight(slug: string): Promise<{ item?: Insight; all: Insight[]; redirect?: string }> {
  const preview = await isPreview()
  const { items, redirects } = await load('insight', preview)
  const all = items as Insight[]
  const item = all.find(i => i.slug === slug)
  return { item, all, redirect: item ? undefined : redirects.get(slug) }
}

export function relatedInsights(all: Insight[], slug: string, topic: string, count = 3): Insight[] {
  const same = all.filter(i => i.slug !== slug && i.topic === topic)
  const other = all.filter(i => i.slug !== slug && i.topic !== topic)
  return [...same, ...other].slice(0, count)
}

/**
 * The production department page: the live version (or the draft in preview),
 * the seed if the studio never imported it, and null if the team hid it.
 */
export async function getProductionPage(): Promise<ProductionPage | null> {
  if (process.env.NEXT_PHASE === 'phase-production-build') return productionSeed
  const preview = await isPreview()
  try {
    const doc = ((await store.list(DOCS)) as unknown as SiteDoc[]).map(materialize).find(d => d.kind === 'page' && d.slug === 'production')
    if (!doc) return productionSeed
    // Pages saved before a section existed get the seed's version of it.
    const withDefaults = (p: ProductionPage): ProductionPage => (p.portfolio ? p : { ...p, portfolio: productionSeed.portfolio })
    if (preview) return withDefaults(doc.draft as ProductionPage)
    return doc.live && !doc.hidden ? withDefaults(doc.live as ProductionPage) : null
  } catch {
    return productionSeed
  }
}

/** People-in-footage flags for a set of videos (true = an identifiable person appears). */
export async function peopleFlags(srcs: string[]): Promise<Record<string, boolean>> {
  const media = await mediaIndex()
  return Object.fromEntries(srcs.map(s => [s, !!media.get(s)?.people]))
}
