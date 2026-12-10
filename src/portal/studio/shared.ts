/**
 * Website studio — types and pure helpers shared by the server (API, public
 * site reader) and the browser (editors, library). No Node imports here.
 */
import type { CaseStudy } from '@/lib/work'
import type { Insight } from '@/lib/insights'
import type { ProductionPage } from '@/lib/production'

/** `page` = a fixed site page (one document per page, e.g. the production department). */
export type DocKind = 'work' | 'insight' | 'page'
export type WorkData = Omit<CaseStudy, 'nextSlug' | 'focal' | 'alts'>
export type InsightData = Insight
export type PageData = ProductionPage
export type DocData = WorkData | InsightData | PageData

export const PAGE_TITLES: Record<string, string> = { production: 'صفحة قسم الإنتاج' }
export const PAGE_PATHS: Record<string, string> = { production: '/services/production' }

export interface Scheduled { at: string; data: DocData; by: string }

export interface SiteDoc {
  id: string
  createdAt: string
  updatedAt: string
  kind: DocKind
  /** Slug of the live version (the draft may carry a different one until published). */
  slug: string
  order: number
  draft: DocData
  live: DocData | null
  scheduled?: Scheduled | null
  /** Taken down from the site but kept. */
  hidden?: boolean
  /** Previous live slugs — the site redirects them to the current one. */
  oldSlugs?: string[]
  reviewRequested?: { by: string; at: string } | null
  publishedAt?: string
  publishedBy?: string
  editedAt?: string
  editedBy?: string
}

export type DocStatus = 'draft' | 'review' | 'scheduled' | 'live' | 'changes' | 'hidden'

export const STATUS_META: Record<DocStatus, { label: string; color: string; hint: string }> = {
  draft: { label: 'مسودة', color: '#6B7A99', hint: 'لم تُنشر بعد — لا يراها الزوار' },
  review: { label: 'بانتظار المراجعة', color: '#D98E04', hint: 'أرسلها أحد الفريق ليعتمدها مشرف' },
  scheduled: { label: 'مجدولة', color: '#1F8FB8', hint: 'ستظهر تلقائياً في موعدها' },
  live: { label: 'منشورة', color: '#2E9E6B', hint: 'ظاهرة الآن على الموقع' },
  changes: { label: 'منشورة · تعديلات غير منشورة', color: '#B0589E', hint: 'الزوار يرون النسخة السابقة حتى تنشر التعديلات' },
  hidden: { label: 'مخفية', color: '#8A8F9E', hint: 'سُحبت من الموقع ولم تُحذف' },
}

/** JSON with sorted keys, so two equal objects always compare equal. */
export function stableJson(v: unknown): string {
  return JSON.stringify(v, (_k, val) =>
    val && typeof val === 'object' && !Array.isArray(val)
      ? Object.fromEntries(Object.entries(val as Record<string, unknown>).filter(([, x]) => x !== undefined).sort(([a], [b]) => (a < b ? -1 : 1)))
      : val,
  )
}

/** Content equality that ignores what publishing stamps on (updatedAt) or tidies (blank FAQs). */
export function sameContent(a: DocData | null | undefined, b: DocData | null | undefined): boolean {
  const norm = (x: DocData | null | undefined) => {
    if (!x) return x
    const { updatedAt: _u, ...rest } = x as DocData & { updatedAt?: string }
    void _u
    const faqs = (rest as { faqs?: { q: string; a: string }[] }).faqs
    return faqs ? { ...rest, faqs: faqs.filter(f => f.q && f.a) } : rest
  }
  return stableJson(norm(a)) === stableJson(norm(b))
}

export function docStatus(d: Pick<SiteDoc, 'draft' | 'live' | 'scheduled' | 'hidden' | 'reviewRequested'>): DocStatus {
  if (d.scheduled) return 'scheduled'
  if (!d.live) return d.reviewRequested ? 'review' : 'draft'
  if (d.hidden) return 'hidden'
  if (!sameContent(d.draft, d.live)) return d.reviewRequested ? 'review' : 'changes'
  return 'live'
}

export function docTitle(kind: DocKind, data: DocData): string {
  if (kind === 'page') return PAGE_TITLES[data.slug] ?? 'صفحة'
  return kind === 'work' ? (data as WorkData).client || 'دراسة حالة بلا اسم' : (data as InsightData).title || 'مقال بلا عنوان'
}

export function docPath(kind: DocKind, slug: string): string {
  if (kind === 'page') return PAGE_PATHS[slug] ?? `/${slug}`
  return kind === 'work' ? `/work/${slug}` : `/insights/${slug}`
}

export const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

const AR_LATIN: Record<string, string> = {
  ا: 'a', أ: 'a', إ: 'e', آ: 'a', ء: '', ؤ: 'o', ئ: 'e', ب: 'b', ت: 't', ث: 'th', ج: 'j', ح: 'h', خ: 'kh', د: 'd', ذ: 'th',
  ر: 'r', ز: 'z', س: 's', ش: 'sh', ص: 's', ض: 'd', ط: 't', ظ: 'z', ع: 'a', غ: 'gh', ف: 'f', ق: 'q', ك: 'k', ل: 'l',
  م: 'm', ن: 'n', ه: 'h', ة: 'a', و: 'w', ي: 'y', ى: 'a', 'ـ': '',
}

/** "مطعم روزا" → "mtam-rwza": a readable latin slug from Arabic or English text. */
export function slugify(text: string): string {
  const words = text.trim().split(/\s+/)
  return words
    .map(w => [...w.replace(/^ال(?=\p{L}{2})/u, 'al-')].map(ch => AR_LATIN[ch] ?? ch).join(''))
    .join('-')
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60)
}

const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩'
export const toArabicDigits = (s: string) => s.replace(/\d/g, d => AR_DIGITS[Number(d)])
export const toLatinDigits = (s: string) => s.replace(/[٠-٩]/g, d => String(AR_DIGITS.indexOf(d)))

/** Insight dates are stored the way the site prints them: "٢٠٢٥-٠٣-١٢". */
export function insightDateToIso(d: string): string { return toLatinDigits(d || '').slice(0, 10) }
export function isoToInsightDate(iso: string): string { return toArabicDigits(iso.slice(0, 10)) }

/** Human labels for the fields of each kind — used by the "what will change" summary. */
export const FIELD_LABELS: Record<DocKind, Record<string, string>> = {
  work: {
    slug: 'الرابط', client: 'اسم العميل', sector: 'القطاع', year: 'السنة', sectorColor: 'لون الهوية', tagline: 'العبارة الرئيسية',
    challenge: 'التحدي', strategy: 'الاستراتيجية', deliverables: 'ما سلّمناه', results: 'النتائج', testimonial: 'شهادة العميل',
    media: 'معرض الصور', ambientReel: 'الفيديو الصامت', spotlightVideo: 'فيديو بالصوت', moreVideos: 'فيديوهات إضافية',
    logo: 'الشعار', disciplines: 'التخصصات',
  },
  insight: {
    slug: 'الرابط', title: 'العنوان', excerpt: 'الوصف المختصر', topic: 'الموضوع', date: 'تاريخ النشر', readingTime: 'مدة القراءة',
    wordCount: 'عدد الكلمات', keywords: 'الكلمات المفتاحية', faqs: 'الأسئلة الشائعة', body: 'نص المقال', updatedAt: 'آخر تحديث',
  },
  page: {
    hero: 'الواجهة', showreel: 'الشو ريل', wall: 'فيديوهات الواجهة', services: 'الخدمات', identity: 'بطاقة الهوية البصرية',
    journey: 'رحلة الإنتاج', reels: 'من إنتاجنا', quality: 'الجودة والمعايير', packages: 'الباقات والأسعار', works: 'أعمال القسم',
    faqs: 'الأسئلة الشائعة', cta: 'الدعوة الختامية', contact: 'بيانات التواصل', form: 'استمارة الباقة المخصصة', seo: 'بيانات قوقل',
  },
}

export function changedFields(kind: DocKind, a: DocData | null, b: DocData): string[] {
  if (!a) return ['أول نشر']
  const keys = new Set([...Object.keys(a), ...Object.keys(b)])
  const out: string[] = []
  for (const k of keys) {
    if (k === 'updatedAt' || k === 'wordCount' || k === 'readingTime') continue
    if (stableJson((a as unknown as Record<string, unknown>)[k]) !== stableJson((b as unknown as Record<string, unknown>)[k])) out.push(FIELD_LABELS[kind][k] ?? k)
  }
  return out
}

/* ── Media ─────────────────────────────────────────────────────────── */

export interface MediaItem {
  id: string
  createdAt: string
  updatedAt: string
  kind: 'image' | 'video'
  src: string
  poster?: string
  name: string
  mime?: string
  bytes?: number
  /** Size of the original file before the browser optimised it. */
  origBytes?: number
  w?: number
  h?: number
  duration?: number
  /** Dominant colour, "#rrggbb". */
  color?: string
  /** Tiny blurred placeholder (data URL). */
  lqip?: string
  alt?: string
  caption?: string
  /** Crop focus in percent. */
  focal?: { x: number; y: number }
  /** A real, identifiable person appears — the site then never autoplays it muted. */
  people?: boolean
  client?: string
  production?: string
  tags?: string[]
  source?: 'upload' | 'site'
  uploadedBy?: string
}

export interface MediaUsage { docId: string; kind: DocKind; title: string; where: string }

export const fmtBytes = (n?: number) => {
  if (!n && n !== 0) return '—'
  if (n < 1024) return `${n} بايت`
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} ك.ب`
  if (n < 1024 ** 3) return `${(n / 1024 / 1024).toFixed(1)} م.ب`
  return `${(n / 1024 ** 3).toFixed(2)} ج.ب`
}

export const fmtDuration = (s?: number) => {
  if (!s && s !== 0) return ''
  const m = Math.floor(s / 60)
  return `${m}:${String(Math.round(s % 60)).padStart(2, '0')}`
}

/** Every media src a document points at, labelled with where it is used. */
export function mediaRefs(kind: DocKind, data: DocData): { src: string; where: string }[] {
  if (kind === 'page') {
    const p = data as PageData
    const out: { src: string; where: string }[] = []
    const vid = (v: { video: string; poster: string } | undefined, where: string) => { if (v) out.push({ src: v.video, where }, { src: v.poster, where: `غلاف ${where}` }) }
    vid(p.showreel, 'الشو ريل')
    p.wall?.forEach(v => vid(v, 'فيديو الواجهة'))
    p.reels?.items.forEach(v => vid(v, 'من إنتاجنا'))
    p.works?.items.forEach(w => { if (w.image) out.push({ src: w.image, where: 'أعمال القسم' }) })
    return out
  }
  if (kind === 'insight') {
    return [...(data as InsightData).body.matchAll(/!\[[^\]]*\]\(([^)\s]+)\)/g)].map(m => ({ src: m[1], where: 'داخل المقال' }))
  }
  const w = data as WorkData
  const out: { src: string; where: string }[] = []
  w.media?.forEach((src, i) => out.push({ src, where: i === 0 ? 'الغلاف' : 'المعرض' }))
  if (w.ambientReel) out.push({ src: w.ambientReel.video, where: 'الفيديو الصامت' }, { src: w.ambientReel.poster, where: 'غلاف الفيديو' })
  if (w.spotlightVideo) out.push({ src: w.spotlightVideo.video, where: 'فيديو بالصوت' }, { src: w.spotlightVideo.poster, where: 'غلاف الفيديو' })
  w.moreVideos?.forEach(v => out.push({ src: v.video, where: 'فيديو إضافي' }, { src: v.poster, where: 'غلاف الفيديو' }))
  if (w.logo) out.push({ src: w.logo.src, where: 'الشعار' })
  return out
}
