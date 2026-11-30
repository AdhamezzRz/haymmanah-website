/**
 * Ads performance — shared types (safe on server and client).
 *
 * One normalised shape for every ad platform, so the pages never care whether
 * numbers came from Meta's Marketing API or the demo generator.
 */

export type AdPlatform = 'meta' | 'tiktok' | 'snapchat' | 'google'

export type RangeKey = '7d' | '14d' | '30d' | '90d' | 'this_month' | 'last_month'

export const RANGES: { key: RangeKey; label: string }[] = [
  { key: '7d', label: 'آخر ٧ أيام' },
  { key: '14d', label: 'آخر ١٤ يوم' },
  { key: '30d', label: 'آخر ٣٠ يوم' },
  { key: '90d', label: 'آخر ٩٠ يوم' },
  { key: 'this_month', label: 'هذا الشهر' },
  { key: 'last_month', label: 'الشهر الماضي' },
]

/** What one "result" means for an account or campaign. */
export type ResultKind = 'purchases' | 'leads' | 'messages' | 'installs' | 'landingViews' | 'clicks' | 'videoViews' | 'reach'

export const RESULT_LABELS: Record<ResultKind, { one: string; many: string; cost: string }> = {
  purchases: { one: 'عملية شراء', many: 'مشتريات', cost: 'تكلفة الشراء' },
  leads: { one: 'عميل محتمل', many: 'عملاء محتملون', cost: 'تكلفة العميل المحتمل' },
  messages: { one: 'محادثة', many: 'محادثات', cost: 'تكلفة المحادثة' },
  installs: { one: 'تثبيت', many: 'تثبيتات', cost: 'تكلفة التثبيت' },
  landingViews: { one: 'زيارة صفحة', many: 'زيارات الصفحة', cost: 'تكلفة الزيارة' },
  clicks: { one: 'نقرة', many: 'نقرات على الرابط', cost: 'تكلفة النقرة' },
  videoViews: { one: 'مشاهدة', many: 'مشاهدات الفيديو', cost: 'تكلفة المشاهدة' },
  reach: { one: 'شخص', many: 'وصول', cost: 'تكلفة الألف وصول' },
}

export interface Metrics {
  spend: number
  impressions: number
  reach: number
  frequency: number
  clicks: number          // link clicks
  ctr: number | null      // link CTR, %
  cpc: number | null
  cpm: number | null
  purchases: number
  purchaseValue: number
  roas: number | null
  leads: number
  messages: number
  installs: number
  landingViews: number
  videoViews: number
  /** Count of the chosen result kind. */
  results: number
  costPerResult: number | null
}

export interface DailyPoint { date: string; spend: number; results: number; clicks: number; impressions: number }

export interface CampaignRow {
  id: string
  name: string
  status: 'active' | 'paused' | 'ended' | 'issue' | 'other'
  statusLabel: string
  objective: string
  objectiveLabel: string
  dailyBudget: number | null
  lifetimeBudget: number | null
  resultKind: ResultKind
  metrics: Metrics
}

export interface AdRow {
  id: string
  name: string
  campaign: string
  thumbnail: string | null
  body: string | null
  resultKind: ResultKind
  metrics: Metrics
}

export interface SplitRow { key: string; label: string; spend: number; impressions: number; clicks: number; results: number }

export interface AudienceRow { age: string; gender: 'male' | 'female' | 'unknown'; spend: number; impressions: number; results: number }

export type Tone = 'good' | 'warn' | 'bad' | 'info'

export interface Insight { id: string; tone: Tone; title: string; body: string }

export interface AccountInfo {
  /** Portal record id (used in URLs). */
  id: string
  externalId: string
  name: string
  platform: AdPlatform
  client: { id: string; name: string; color?: string } | null
  currency: string
  status: 'active' | 'disabled' | 'unsettled' | 'review' | 'closed' | 'other'
  statusLabel: string
  amountSpent: number | null
  spendCap: number | null
  balance: number | null
  monthlyBudget: number | null
  targetCpr: number | null
  demo: boolean
}

export interface RangeInfo { key: RangeKey; label: string; since: string; until: string; prevSince: string; prevUntil: string; days: number }

export interface AccountReport {
  account: AccountInfo
  range: RangeInfo
  resultKind: ResultKind
  current: Metrics
  previous: Metrics
  daily: DailyPoint[]
  campaigns: CampaignRow[]
  platforms: SplitRow[]
  audience: AudienceRow[]
  topAds: AdRow[]
  insights: Insight[]
  health: Tone
  fetchedAt: string
}

/** Lighter per-account row for the portfolio overview. */
export interface PortfolioRow {
  account: AccountInfo
  resultKind: ResultKind
  current: Metrics
  previous: Metrics
  dailySpend: number[]
  health: Tone
  headline: Insight | null
  error?: string
}

export interface PortfolioReport {
  range: RangeInfo
  rows: PortfolioRow[]
  /** Totals per currency (most agencies: just SAR). */
  totals: { currency: string; spend: number; prevSpend: number; impressions: number; clicks: number; purchaseValue: number; /** spend of the accounts that report sales — the honest ROAS base */ purchaseSpend: number; accounts: number }[]
  alerts: (Insight & { accountId: string; accountName: string })[]
  connected: boolean
  fetchedAt: string
}

/* ── shared maths (pure) ─────────────────────────────────────────────── */

export function emptyMetrics(): Metrics {
  return { spend: 0, impressions: 0, reach: 0, frequency: 0, clicks: 0, ctr: null, cpc: null, cpm: null, purchases: 0, purchaseValue: 0, roas: null, leads: 0, messages: 0, installs: 0, landingViews: 0, videoViews: 0, results: 0, costPerResult: null }
}

/** Recompute every ratio from the base sums, so all screens agree to the halala. */
export function finalize(m: Metrics, kind: ResultKind): Metrics {
  const out = { ...m }
  out.ctr = m.impressions > 0 ? (m.clicks / m.impressions) * 100 : null
  out.cpc = m.clicks > 0 ? m.spend / m.clicks : null
  out.cpm = m.impressions > 0 ? (m.spend / m.impressions) * 1000 : null
  out.roas = m.spend > 0 && m.purchaseValue > 0 ? m.purchaseValue / m.spend : null
  if (!out.frequency && m.reach > 0) out.frequency = m.impressions / m.reach
  out.results = resultCount(m, kind)
  out.costPerResult = kind === 'reach'
    ? (m.reach > 0 ? (m.spend / m.reach) * 1000 : null)
    : (out.results > 0 ? m.spend / out.results : null)
  return out
}

export function resultCount(m: Metrics, kind: ResultKind): number {
  switch (kind) {
    case 'purchases': return m.purchases
    case 'leads': return m.leads
    case 'messages': return m.messages
    case 'installs': return m.installs
    case 'landingViews': return m.landingViews
    case 'clicks': return m.clicks
    case 'videoViews': return m.videoViews
    case 'reach': return m.reach
  }
}

/** The most valuable result this account actually produced. */
export function pickResultKind(m: Metrics): ResultKind {
  if (m.purchases > 0) return 'purchases'
  if (m.leads > 0) return 'leads'
  if (m.messages > 0) return 'messages'
  if (m.installs > 0) return 'installs'
  if (m.landingViews > 0) return 'landingViews'
  return 'clicks'
}

/** % change, or null when there is nothing to compare against. */
export function delta(cur: number | null, prev: number | null): number | null {
  if (cur === null || prev === null || !Number.isFinite(cur) || !Number.isFinite(prev) || prev === 0) return null
  return ((cur - prev) / Math.abs(prev)) * 100
}

/** For costs, down is good. */
export const LOWER_IS_BETTER = new Set(['costPerResult', 'cpc', 'cpm'])
