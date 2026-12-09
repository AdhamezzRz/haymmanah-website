/**
 * Coerce whatever the editor sends into a well-formed draft. Unknown keys are
 * dropped, strings are trimmed to sane lengths, media paths must be local.
 */
import { sectors, disciplines } from '@/lib/work'
import { articleStats } from '@/lib/article'
import type { DocKind, InsightData, WorkData, DocData } from './shared'

type Obj = Record<string, unknown>
const isObj = (v: unknown): v is Obj => !!v && typeof v === 'object' && !Array.isArray(v)
const str = (v: unknown, max = 400) => (typeof v === 'string' ? v.slice(0, max) : '')
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : [])
const strs = (v: unknown, max = 200, limit = 60) => arr(v).map(x => str(x, max).trim()).filter(Boolean).slice(0, limit)
/** Local media path (/m/…, /work/…, /logos/…) — never a remote or script URL. */
const localSrc = (v: unknown) => {
  const s = str(v, 300).trim()
  return /^\/(m|work|logos|images|learn)\/[\w\-./]+$/.test(s) && !s.includes('..') ? s : ''
}
const video = (v: unknown) => {
  if (!isObj(v)) return undefined
  const video = localSrc(v.video), poster = localSrc(v.poster)
  return video ? { video, poster } : undefined
}
const slug = (v: unknown) => str(v, 80).trim().toLowerCase()

export function sanitizeWork(input: unknown): WorkData {
  const d = isObj(input) ? input : {}
  const out: WorkData = {
    slug: slug(d.slug),
    client: str(d.client, 120).trim(),
    sector: ((sectors as string[]).includes(String(d.sector)) ? d.sector : sectors[0]) as WorkData['sector'],
    year: Math.min(2100, Math.max(2000, Math.round(Number(d.year) || new Date().getFullYear()))),
    sectorColor: /^#[0-9a-f]{6}$/i.test(String(d.sectorColor)) ? String(d.sectorColor) : '#1d2f7a',
    tagline: str(d.tagline, 200),
    challenge: str(d.challenge, 3000),
    strategy: str(d.strategy, 3000),
    deliverables: strs(d.deliverables, 160, 20),
    disciplines: strs(d.disciplines).filter(x => (disciplines as string[]).includes(x)) as WorkData['disciplines'],
    media: arr(d.media).map(localSrc).filter(Boolean).slice(0, 60),
  }
  const results = arr(d.results).filter(isObj).map(r => ({ label: str(r.label, 80).trim(), value: str(r.value, 40).trim() })).filter(r => r.label && r.value).slice(0, 8)
  if (results.length) out.results = results
  if (isObj(d.testimonial) && str(d.testimonial.quote).trim()) {
    out.testimonial = { quote: str(d.testimonial.quote, 600), author: str(d.testimonial.author, 80), role: str(d.testimonial.role, 80) }
  }
  const amb = video(d.ambientReel); if (amb) out.ambientReel = amb
  const spot = video(d.spotlightVideo); if (spot) out.spotlightVideo = spot
  const more = arr(d.moreVideos).filter(isObj).map(v => {
    const base = video(v)
    if (!base) return null
    const label = str(v.label, 120).trim()
    return { ...base, ...(label ? { label } : {}), ...(v.withSound ? { withSound: true } : {}) }
  }).filter(Boolean) as NonNullable<WorkData['moreVideos']>
  if (more.length) out.moreVideos = more.slice(0, 12)
  if (isObj(d.logo) && localSrc(d.logo.src)) {
    out.logo = { src: localSrc(d.logo.src), width: Math.max(1, Math.round(Number(d.logo.width) || 290)), height: Math.max(1, Math.round(Number(d.logo.height) || 110)) }
  }
  return out
}

export function sanitizeInsight(input: unknown): InsightData {
  const d = isObj(input) ? input : {}
  const body = str(d.body, 120_000)
  const st = articleStats(body)
  const faqs = arr(d.faqs).filter(isObj).map(f => ({ q: str(f.q, 300).trim(), a: str(f.a, 1500).trim() })).filter(f => f.q || f.a).slice(0, 12)
  const out: InsightData = {
    slug: slug(d.slug),
    title: str(d.title, 160),
    excerpt: str(d.excerpt, 400),
    topic: str(d.topic, 60).trim(),
    date: /^[٠-٩0-9]{4}-[٠-٩0-9]{2}-[٠-٩0-9]{2}$/.test(String(d.date)) ? String(d.date) : '',
    readingTime: st.readingTime,
    wordCount: st.words,
    keywords: strs(d.keywords, 80, 15),
    faqs,
    body,
  }
  if (typeof d.updatedAt === 'string') out.updatedAt = d.updatedAt.slice(0, 40)
  return out
}

export function sanitize(kind: DocKind, input: unknown): DocData {
  return kind === 'work' ? sanitizeWork(input) : sanitizeInsight(input)
}
