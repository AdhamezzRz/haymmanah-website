/**
 * Coerce whatever the editor sends into a well-formed draft. Unknown keys are
 * dropped, strings are trimmed to sane lengths, media paths must be local.
 */
import { sectors, disciplines } from '@/lib/work'
import { articleStats } from '@/lib/article'
import type { DocKind, InsightData, WorkData, DocData, PageData } from './shared'
import { productionSeed, PROD_ICONS, type ProdPackage } from '@/lib/production'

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

const num = (v: unknown) => { const n = Math.round(Number(v)); return Number.isFinite(n) && n > 0 ? Math.min(n, 10_000_000) : undefined }
/** Site-internal link ("/services/…", "#packages") — never an external or script URL. */
const localHref = (v: unknown, fallback: string) => {
  const s = str(v, 200).trim()
  return /^(\/[\w\-./#?=&]*|#[\w-]+)$/.test(s) && !s.startsWith('//') ? s : fallback
}
const digits = (v: unknown) => str(v, 20).replace(/[^\d]/g, '').slice(0, 15)

export function sanitizePage(input: unknown): PageData {
  const d = isObj(input) ? input : {}
  const S = productionSeed
  const o = (k: string): Obj => (isObj(d[k]) ? (d[k] as Obj) : {})
  const t = (obj: Obj, k: string, max = 300) => str(obj[k], max)
  const hero = o('hero'), services = o('services'), identity = o('identity'), journey = o('journey'), reels = o('reels')
  const portfolio = o('portfolio'), quality = o('quality'), packages = o('packages'), works = o('works'), cta = o('cta'), contact = o('contact'), form = o('form'), seo = o('seo')
  const list = (v: unknown, max = 160, limit = 30) => arr(v).map(x => str(x, max)).slice(0, limit)
  const out: PageData = {
    slug: 'production',
    hero: {
      eyebrow: t(hero, 'eyebrow', 60), title: t(hero, 'title', 80), highlight: t(hero, 'highlight', 80), lead: t(hero, 'lead', 400),
      ctaPrimary: t(hero, 'ctaPrimary', 40) || S.hero.ctaPrimary, ctaSecondary: t(hero, 'ctaSecondary', 40) || S.hero.ctaSecondary,
    },
    wall: arr(d.wall).map(video).filter(Boolean).slice(0, 6) as PageData['wall'],
    services: {
      title: t(services, 'title', 80),
      items: arr(services.items).filter(isObj).map(x => ({ title: str(x.title, 80), text: str(x.text, 300), icon: PROD_ICONS[String(x.icon)] ? String(x.icon) : 'camera' })).slice(0, 12),
    },
    identity: {
      show: identity.show !== false, badge: t(identity, 'badge', 60), title: t(identity, 'title', 80), text: t(identity, 'text', 300),
      linkLabel: t(identity, 'linkLabel', 40), href: localHref(identity.href, S.identity.href),
    },
    journey: {
      title: t(journey, 'title', 120), lead: t(journey, 'lead', 300),
      phases: arr(journey.phases).filter(isObj).map(ph => ({
        title: str(ph.title, 60), subtitle: str(ph.subtitle, 120), outputs: str(ph.outputs, 300),
        steps: arr(ph.steps).filter(isObj).map(x => ({ title: str(x.title, 80), text: str(x.text, 300) })).slice(0, 14),
      })).slice(0, 5),
    },
    reels: {
      title: t(reels, 'title', 80), lead: t(reels, 'lead', 200),
      items: arr(reels.items).filter(isObj).map(x => {
        const v = video(x)
        if (!v) return null
        const ws = slug(x.workSlug)
        return { ...v, client: str(x.client, 80), sector: str(x.sector, 40), ...(ws ? { workSlug: ws } : {}) }
      }).filter(Boolean).slice(0, 12) as PageData['reels']['items'],
    },
    portfolio: isObj(d.portfolio) ? {
      title: t(portfolio, 'title', 80), lead: t(portfolio, 'lead', 300),
      categories: arr(portfolio.categories).filter(isObj).map((c, i) => ({
        id: slug(c.id) || `c${i + 1}`,
        label: str(c.label, 40),
        items: arr(c.items).filter(isObj).map(x => {
          const v = video(x)
          if (!v) return null
          const ws = slug(x.workSlug), cl = str(x.client, 80).trim()
          return { ...v, title: str(x.title, 100), ...(cl ? { client: cl } : {}), ...(ws ? { workSlug: ws } : {}) }
        }).filter(Boolean).slice(0, 40) as PageData['portfolio']['categories'][number]['items'],
      })).slice(0, 16),
    } : JSON.parse(JSON.stringify(S.portfolio)),
    quality: { title: t(quality, 'title', 80), stages: list(quality.stages, 120, 12), checks: list(quality.checks, 160, 12), equipment: t(quality, 'equipment', 600) },
    packages: {
      title: t(packages, 'title', 80), lead: t(packages, 'lead', 300), notes: list(packages.notes, 400, 8),
      items: arr(packages.items).filter(isObj).map((x, i) => {
        const p: ProdPackage = {
          id: slug(x.id) || `p${i + 1}`, label: str(x.label, 30), name: str(x.name, 40), priceNote: str(x.priceNote, 80),
          features: list(x.features, 200, 16), cta: str(x.cta, 40) || 'احجز هذه الباقة',
        }
        const pf = num(x.priceFrom), pt = num(x.priceTo), ptx = str(x.priceText, 40)
        if (pf) p.priceFrom = pf
        if (pt && pf && pt > pf) p.priceTo = pt
        if (ptx) p.priceText = ptx
        if (x.featured) p.featured = true
        if (str(x.badge, 30)) p.badge = str(x.badge, 30)
        if (x.custom) p.custom = true
        return p
      }).slice(0, 6),
    },
    works: {
      title: t(works, 'title', 80),
      items: arr(works.items).filter(isObj).map(x => {
        const ws = slug(x.workSlug), img = localSrc(x.image), res = str(x.result, 80).trim()
        return { client: str(x.client, 80), kind: str(x.kind, 120), ...(ws ? { workSlug: ws } : {}), ...(img ? { image: img } : {}), ...(res ? { result: res } : {}) }
      }).slice(0, 9),
    },
    faqs: arr(d.faqs).filter(isObj).map(f => ({ q: str(f.q, 300), a: str(f.a, 1500) })).slice(0, 16),
    cta: { title: t(cta, 'title', 120), button: t(cta, 'button', 50) || S.cta.button },
    contact: { whatsapp: digits(contact.whatsapp), email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(str(contact.email, 120).trim()) ? str(contact.email, 120).trim() : '' },
    form: {
      title: t(form, 'title', 80), lead: t(form, 'lead', 400),
      sectors: list(form.sectors, 60, 30), services: list(form.services, 80, 20), reels: list(form.reels, 40, 10), photos: list(form.photos, 40, 10),
      locations: list(form.locations, 60, 10), budgets: list(form.budgets, 60, 10), starts: list(form.starts, 40, 10), contactTimes: list(form.contactTimes, 40, 10),
      after: arr(form.after).filter(isObj).map(x => ({ title: str(x.title, 80), text: str(x.text, 200) })).slice(0, 5),
      notes: list(form.notes, 200, 6),
    },
    seo: { title: t(seo, 'title', 90), description: t(seo, 'description', 200) },
  }
  const reel = video(d.showreel); if (reel) out.showreel = reel
  return out
}

export function sanitize(kind: DocKind, input: unknown): DocData {
  if (kind === 'page') return sanitizePage(input)
  return kind === 'work' ? sanitizeWork(input) : sanitizeInsight(input)
}
