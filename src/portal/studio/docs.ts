/**
 * Website studio — document storage (server only).
 *
 * Every case study and article on himna.sa is one `SiteDoc` in the
 * `site_docs` collection, holding two copies: `draft` (what the team edits,
 * autosaved) and `live` (what visitors see). Publishing copies draft → live
 * and keeps a revision. Scheduling parks a frozen copy in `scheduled`; the
 * first read after its time promotes it, so no background job is needed.
 *
 * The content that used to be hard-coded in `src/lib/work.ts` and
 * `src/lib/insights.ts` is imported once as published docs (`ensureSeeded`).
 * Anything added to those files later is picked up the same way, and the
 * public reader falls back to them whenever the store is empty or unreadable.
 */
import { store } from '../store'
import { work as seedWork, type CaseStudy } from '@/lib/work'
import { insights as seedInsights } from '@/lib/insights'
import { productionSeed } from '@/lib/production'
import type { DocData, DocKind, InsightData, PageData, SiteDoc, WorkData, Scheduled } from './shared'
import { stableJson, sameContent } from './shared'

export const DOCS = 'site_docs'
export const META = '_site'
export const REVS = '_site_rev'
const MAX_REVS_PER_DOC = 30

export interface Revision {
  id: string
  createdAt: string
  docId: string
  at: string
  by: string
  note: string
  data: DocData
}

export function stripWork(c: CaseStudy): WorkData {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { nextSlug, focal, alts, ...rest } = c
  return JSON.parse(JSON.stringify(rest)) as WorkData
}

const seedKey = (kind: DocKind, slug: string) => `${kind}:${slug}`

export async function seededKeys(): Promise<Set<string>> {
  const meta = await store.get(META, 'meta')
  return new Set(Array.isArray(meta?.seeded) ? (meta.seeded as string[]) : [])
}

let seeding: Promise<void> | null = null

/** Import the hard-coded site content into the studio (once per item). */
export function ensureSeeded(): Promise<void> {
  seeding ??= (async () => {
    const seeded = await seededKeys()
    const docs = (await store.list(DOCS)) as unknown as SiteDoc[]
    const taken = new Set(docs.map(d => seedKey(d.kind, d.slug)))
    let order = docs.reduce((m, d) => Math.max(m, d.order ?? 0), 0)
    const fresh = docs.length === 0
    const added: string[] = []
    const add = async (kind: DocKind, slug: string, data: DocData, i: number) => {
      const key = seedKey(kind, slug)
      if (seeded.has(key)) return
      added.push(key)
      if (taken.has(key)) return
      order = fresh ? (i + 1) * 10 : order + 10
      const now = new Date().toISOString()
      await store.insert(DOCS, { kind, slug, order, draft: data, live: data, publishedAt: now, publishedBy: 'الموقع الأصلي' })
    }
    for (const [i, c] of seedWork.entries()) await add('work', c.slug, stripWork(c), i)
    for (const [i, ins] of seedInsights.entries()) await add('insight', ins.slug, JSON.parse(JSON.stringify(ins)) as InsightData, i)
    await add('page', 'production', JSON.parse(JSON.stringify(productionSeed)) as DocData, 0)
    if (added.length) await store.upsert(META, 'meta', { seeded: [...seeded, ...added] })
    await migratePortfolio()
  })().finally(() => { seeding = null })
  return seeding
}

/**
 * The production page gained a portfolio section (2026-12-28). A page saved
 * before that has none — give its draft and live version the seed's, once.
 */
async function migratePortfolio() {
  const flag = await store.get('_site', 'page-portfolio-1')
  if (flag?.done) return
  const docs = (await store.list(DOCS)) as unknown as SiteDoc[]
  const page = docs.find(d => d.kind === 'page' && d.slug === 'production')
  if (page) {
    const fill = (x: DocData | null | undefined) => (x && !(x as PageData).portfolio ? { ...x, portfolio: JSON.parse(JSON.stringify(productionSeed.portfolio)) } : x)
    await store.update(DOCS, page.id, { draft: fill(page.draft), live: fill(page.live) } as unknown as Record<string, unknown>)
  }
  await store.upsert('_site', 'page-portfolio-1', { done: true })
}

/** Promote a due schedule. Returns the doc as it should be seen now. */
export function materialize(d: SiteDoc): SiteDoc {
  if (!d.scheduled || Date.parse(d.scheduled.at) > Date.now()) return d
  const s = d.scheduled
  const data = d.kind === 'insight' ? ({ ...s.data, updatedAt: s.at } as DocData) : s.data
  const next: SiteDoc = {
    ...d,
    live: data,
    // Untouched since scheduling → the draft *is* what went live.
    draft: sameContent(d.draft, s.data) ? data : d.draft,
    slug: s.data.slug,
    oldSlugs: d.live && d.live.slug !== s.data.slug ? [...new Set([...(d.oldSlugs ?? []), d.live.slug])] : d.oldSlugs,
    scheduled: null,
    hidden: false,
    reviewRequested: null,
    publishedAt: s.at,
    publishedBy: s.by,
  }
  // Persist in the background; readers already get the promoted view.
  void store.update(DOCS, d.id, next as unknown as Record<string, unknown>).then(() => addRevision(d.id, s.by, 'نُشرت تلقائياً في موعدها', data))
  return next
}

export async function listDocs(kind?: DocKind): Promise<SiteDoc[]> {
  const rows = ((await store.list(DOCS)) as unknown as SiteDoc[]).map(materialize)
  return rows.filter(d => !kind || d.kind === kind).sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
}

export async function getDoc(id: string): Promise<SiteDoc | undefined> {
  const d = (await store.get(DOCS, id)) as unknown as SiteDoc | undefined
  return d ? materialize(d) : undefined
}

export async function saveDoc(id: string, patch: Partial<SiteDoc>): Promise<SiteDoc | undefined> {
  return (await store.update(DOCS, id, patch as unknown as Record<string, unknown>)) as unknown as SiteDoc | undefined
}

export async function addRevision(docId: string, by: string, note: string, data: DocData) {
  const all = (await store.list(REVS)) as unknown as Revision[]
  const mine = all.filter(r => r.docId === docId)
  const last = mine.sort((a, b) => b.at.localeCompare(a.at))[0]
  if (last && stableJson(last.data) === stableJson(data) && last.note === note) return
  await store.insert(REVS, { docId, at: new Date().toISOString(), by, note, data })
  if (mine.length + 1 > MAX_REVS_PER_DOC) {
    for (const old of mine.slice(MAX_REVS_PER_DOC - 1)) await store.remove(REVS, old.id)
  }
}

export async function listRevisions(docId: string): Promise<Revision[]> {
  return ((await store.list(REVS)) as unknown as Revision[]).filter(r => r.docId === docId).sort((a, b) => b.at.localeCompare(a.at))
}

export async function removeRevisions(docId: string) {
  for (const r of await listRevisions(docId)) await store.remove(REVS, r.id)
}

/** Is this slug free for `kind` (ignoring the doc itself)? Checks live, draft, scheduled and redirect slugs. */
export async function slugOwner(kind: DocKind, slug: string, exceptId?: string): Promise<SiteDoc | undefined> {
  const docs = await listDocs(kind)
  return docs.find(d => d.id !== exceptId && (d.slug === slug || d.draft.slug === slug || d.scheduled?.data.slug === slug || d.oldSlugs?.includes(slug)))
}

export function emptyDraft(kind: DocKind, title: string, slug: string): DocData {
  if (kind === 'work') {
    const w: WorkData = {
      slug, client: title, sector: 'مطاعم', year: new Date().getFullYear(), sectorColor: '#1d2f7a',
      tagline: '', challenge: '', strategy: '', deliverables: [], disciplines: [], media: [],
    }
    return w
  }
  const i: InsightData = {
    slug, title, excerpt: '', topic: 'التسويق الرقمي', date: new Date().toISOString().slice(0, 10).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[Number(d)]),
    readingTime: 1, wordCount: 0, keywords: [], faqs: [], body: '',
  }
  return i
}

export type { Scheduled }
