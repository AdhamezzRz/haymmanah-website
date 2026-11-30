/**
 * Demo ad accounts — deterministic, realistic numbers so the whole ads area can
 * be explored before (or without) connecting Meta. Same account + same day
 * always gives the same numbers, so ranges and comparisons stay consistent.
 */
import { emptyMetrics, finalize, type AdRow, type AudienceRow, type CampaignRow, type DailyPoint, type Metrics, type RangeInfo, type ResultKind, type SplitRow } from './types'

interface Profile {
  name: string
  kind: ResultKind
  dailySpend: number
  cpm: number
  ctr: number          // link CTR %
  convRate: number     // results per link click
  aov?: number         // average order value for purchases
  freqPerDay: number
  trend: number        // CPR drift per 30 days (+0.2 = 20% more expensive)
  stopLastDays?: number
  campaigns: { name: string; objective: string; share: number; eff: number; status?: CampaignRow['status'] }[]
  ads: string[]
}

export const DEMO_PROFILES: Record<string, Profile> = {
  'demo-1': {
    name: 'مطعم الديوان', kind: 'messages', dailySpend: 420, cpm: 14, ctr: 1.9, convRate: 0.22, freqPerDay: 0.07, trend: -0.12,
    campaigns: [
      { name: 'طلبات واتساب — الرياض', objective: 'OUTCOME_ENGAGEMENT', share: 0.55, eff: 1.25 },
      { name: 'قائمة الشتاء الجديدة', objective: 'OUTCOME_ENGAGEMENT', share: 0.3, eff: 0.95 },
      { name: 'وعي — افتتاح فرع الملقا', objective: 'OUTCOME_AWARENESS', share: 0.15, eff: 1 },
    ],
    ads: ['فيديو المندي ١٥ث', 'كاروسيل أطباق الشتاء', 'ريل الشيف', 'صورة عرض الغداء'],
  },
  'demo-2': {
    name: 'معرض المسار للسيارات', kind: 'leads', dailySpend: 650, cpm: 19, ctr: 0.62, convRate: 0.08, freqPerDay: 0.16, trend: 0.35,
    campaigns: [
      { name: 'نموذج تمويل — سيدان ٢٠٢٦', objective: 'OUTCOME_LEADS', share: 0.5, eff: 1.1 },
      { name: 'إعادة استهداف زوار الموقع', objective: 'OUTCOME_LEADS', share: 0.3, eff: 1.35 },
      { name: 'عروض نهاية العام', objective: 'OUTCOME_LEADS', share: 0.2, eff: 0, status: 'active' },
    ],
    ads: ['فيديو جولة داخل السيارة', 'صورة القسط الشهري', 'كاروسيل الموديلات', 'ريل التسليم'],
  },
  'demo-3': {
    name: 'متجر عطور ليالي', kind: 'purchases', dailySpend: 900, cpm: 16, ctr: 1.45, convRate: 0.012, aov: 380, freqPerDay: 0.06, trend: -0.05,
    campaigns: [
      { name: 'Advantage+ — كل المنتجات', objective: 'OUTCOME_SALES', share: 0.6, eff: 1.2 },
      { name: 'إعادة استهداف السلة', objective: 'OUTCOME_SALES', share: 0.25, eff: 1.6 },
      { name: 'إطلاق عطر «سدو»', objective: 'OUTCOME_SALES', share: 0.15, eff: 0.7 },
    ],
    ads: ['فيديو فتح العلبة', 'صورة مجموعة الهدايا', 'ريل «سدو»', 'كاروسيل الأكثر مبيعاً'],
  },
  'demo-4': {
    name: 'شقق الروابي', kind: 'leads', dailySpend: 260, cpm: 12, ctr: 1.1, convRate: 0.05, freqPerDay: 0.1, trend: 0.08, stopLastDays: 2,
    campaigns: [
      { name: 'حجز معاينة — حي النرجس', objective: 'OUTCOME_LEADS', share: 0.7, eff: 1 },
      { name: 'جولة فيديو ٣٦٠', objective: 'OUTCOME_ENGAGEMENT', share: 0.3, eff: 0.9, status: 'paused' },
    ],
    ads: ['فيديو الجولة', 'صورة المخطط', 'كاروسيل المرافق'],
  },
}

/* tiny seeded PRNG (mulberry32) */
function rng(seed: string) {
  let h = 1779033703 ^ seed.length
  for (let i = 0; i < seed.length; i++) { h = Math.imul(h ^ seed.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19) }
  let a = h >>> 0
  return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}

const DAY = 86_400_000
const dates = (since: string, until: string) => {
  const out: string[] = []
  for (let t = Date.parse(`${since}T00:00:00Z`); t <= Date.parse(`${until}T00:00:00Z`); t += DAY) out.push(new Date(t).toISOString().slice(0, 10))
  return out
}

function dayMetrics(id: string, p: Profile, date: string, today: string): Metrics {
  const r = rng(`${id}:${date}`)
  const m = emptyMetrics()
  const ageDays = (Date.parse(`${today}T00:00:00Z`) - Date.parse(`${date}T00:00:00Z`)) / DAY
  if (p.stopLastDays && ageDays < p.stopLastDays) return m
  const weekday = new Date(`${date}T00:00:00Z`).getUTCDay()
  const weekend = weekday === 5 || weekday === 6 ? 1.15 : 1   // Fri/Sat busier in KSA
  const drift = 1 + p.trend * (-ageDays / 30)                  // cost drift toward today
  m.spend = Math.round(p.dailySpend * weekend * (0.82 + r() * 0.36) * 100) / 100
  m.impressions = Math.round((m.spend / (p.cpm * (0.9 + r() * 0.2))) * 1000)
  m.clicks = Math.round(m.impressions * (p.ctr / 100) * (0.85 + r() * 0.3))
  const conv = Math.max(0, m.clicks * p.convRate * (0.75 + r() * 0.5) / Math.max(0.5, drift))
  m.reach = Math.round(m.impressions / (1.25 + r() * 0.2))
  m.landingViews = Math.round(m.clicks * 0.78)
  m.videoViews = Math.round(m.impressions * 0.21)
  if (p.kind === 'messages') m.messages = Math.round(conv)
  if (p.kind === 'leads') { m.leads = Math.round(conv); m.messages = Math.round(conv * 0.3) }
  if (p.kind === 'purchases') { m.purchases = Math.round(conv); m.purchaseValue = Math.round(m.purchases * (p.aov ?? 300) * (0.85 + r() * 0.3)) }
  return m
}

function sum(ms: Metrics[], days: number, p: Profile): Metrics {
  const t = emptyMetrics()
  for (const m of ms) {
    t.spend += m.spend; t.impressions += m.impressions; t.clicks += m.clicks; t.purchases += m.purchases; t.purchaseValue += m.purchaseValue
    t.leads += m.leads; t.messages += m.messages; t.installs += m.installs; t.landingViews += m.landingViews; t.videoViews += m.videoViews
  }
  // people overlap across days: reach grows slower than impressions
  t.frequency = t.impressions > 0 ? Math.min(9, 1.15 + days * p.freqPerDay) : 0
  t.reach = t.frequency > 0 ? Math.round(t.impressions / t.frequency) : 0
  t.spend = Math.round(t.spend * 100) / 100
  return t
}

function windowMetrics(id: string, p: Profile, since: string, until: string, today: string) {
  const ds = dates(since, until)
  const days = ds.map(d => dayMetrics(id, p, d, today))
  return { ds, days, total: sum(days, ds.length, p) }
}

export function demoAccountInfo(externalId: string) {
  const p = DEMO_PROFILES[externalId]
  return { name: p?.name ?? externalId, currency: 'SAR', status: 'active' as const, statusLabel: 'نشط', amountSpent: p ? p.dailySpend * 410 : 0, spendCap: externalId === 'demo-3' ? Math.round(DEMO_PROFILES['demo-3'].dailySpend * 410 * 1.06) : null, balance: null }
}

export function demoPortfolioRow(externalId: string, range: RangeInfo, today: string) {
  const p = DEMO_PROFILES[externalId] ?? DEMO_PROFILES['demo-1']
  const cur = windowMetrics(externalId, p, range.since, range.until, today)
  const prev = windowMetrics(externalId, p, range.prevSince, range.prevUntil, today)
  const daily: DailyPoint[] = cur.ds.map((date, i) => { const m = finalize(cur.days[i], p.kind); return { date, spend: m.spend, clicks: m.clicks, impressions: m.impressions, results: m.results } })
  return { info: demoAccountInfo(externalId), kind: p.kind, current: cur.total, previous: prev.total, daily }
}

export function demoAccountReport(externalId: string, range: RangeInfo, today: string, forcedKind: ResultKind | null) {
  const p = DEMO_PROFILES[externalId] ?? DEMO_PROFILES['demo-1']
  const base = demoPortfolioRow(externalId, range, today)
  const kind = forcedKind ?? p.kind
  const total = base.current
  const r = rng(`${externalId}:${range.since}:${range.until}`)

  const campaigns: CampaignRow[] = p.campaigns.map((c, i) => {
    const m = emptyMetrics()
    const share = c.share * (0.92 + r() * 0.16)
    m.spend = Math.round(total.spend * share * 100) / 100
    m.impressions = Math.round(total.impressions * share * (0.9 + r() * 0.2))
    m.clicks = Math.round(total.clicks * share * (c.objective === 'OUTCOME_AWARENESS' ? 0.35 : 1) * (0.9 + r() * 0.2))
    m.reach = Math.round(total.reach * share * 1.1)
    m.frequency = total.frequency
    m.landingViews = Math.round(m.clicks * 0.78)
    const eff = c.eff * share
    m.messages = Math.round(total.messages * eff)
    m.leads = Math.round(total.leads * eff)
    m.purchases = Math.round(total.purchases * eff)
    m.purchaseValue = Math.round(total.purchaseValue * eff)
    const ck: ResultKind = c.objective === 'OUTCOME_AWARENESS' ? 'reach' : kind
    const status = c.status ?? 'active'
    return {
      id: `${externalId}-c${i + 1}`, name: c.name, status, statusLabel: status === 'active' ? 'تعمل' : status === 'paused' ? 'متوقفة' : 'مؤرشفة',
      objective: c.objective, objectiveLabel: ({ OUTCOME_ENGAGEMENT: 'تفاعل / رسائل', OUTCOME_LEADS: 'عملاء محتملون', OUTCOME_SALES: 'مبيعات', OUTCOME_AWARENESS: 'وعي ووصول' } as Record<string, string>)[c.objective] ?? c.objective,
      dailyBudget: Math.round(p.dailySpend * c.share / 5) * 5, lifetimeBudget: null,
      resultKind: ck, metrics: finalize(m, ck),
    }
  }).sort((a, b) => b.metrics.spend - a.metrics.spend)

  const plat: [string, string, number, number][] = [['instagram', 'إنستقرام', 0.62, 1.12], ['facebook', 'فيسبوك', 0.3, 0.8], ['audience_network', 'شبكة الجمهور', 0.05, 0.25], ['messenger', 'ماسنجر', 0.03, 0.6]]
  const resTotal = finalize(total, kind).results
  const platforms: SplitRow[] = plat.map(([key, label, s, e]) => ({ key, label, spend: Math.round(total.spend * s), impressions: Math.round(total.impressions * s * (key === 'audience_network' ? 1.8 : 1)), clicks: Math.round(total.clicks * s * e), results: Math.round(resTotal * s * e) }))

  const ages = ['18-24', '25-34', '35-44', '45-54', '55-64', '65+']
  const ageW = p.kind === 'leads' ? [0.1, 0.34, 0.31, 0.16, 0.07, 0.02] : [0.22, 0.38, 0.22, 0.11, 0.05, 0.02]
  const femaleShare = externalId === 'demo-3' ? 0.68 : externalId === 'demo-2' ? 0.22 : 0.46
  const audience: AudienceRow[] = []
  ages.forEach((age, i) => {
    for (const g of ['female', 'male'] as const) {
      const w = ageW[i] * (g === 'female' ? femaleShare : 1 - femaleShare) * (0.9 + r() * 0.2)
      audience.push({ age, gender: g, spend: Math.round(total.spend * w), impressions: Math.round(total.impressions * w), results: Math.round(resTotal * w * (i === 1 ? 1.15 : 1)) })
    }
  })

  const topAds: AdRow[] = p.ads.map((name, i) => {
    const m = emptyMetrics()
    const s = [0.38, 0.27, 0.2, 0.15][i] ?? 0.1
    const e = [1.3, 0.95, 1.05, 0.7][i] ?? 1
    m.spend = Math.round(total.spend * s * 100) / 100
    m.impressions = Math.round(total.impressions * s)
    m.clicks = Math.round(total.clicks * s * e)
    m.reach = Math.round(m.impressions / 1.6)
    m.messages = Math.round(total.messages * s * e); m.leads = Math.round(total.leads * s * e)
    m.purchases = Math.round(total.purchases * s * e); m.purchaseValue = Math.round(total.purchaseValue * s * e)
    return { id: `${externalId}-ad${i + 1}`, name, campaign: campaigns[i % campaigns.length].name, thumbnail: null, body: null, resultKind: kind, metrics: finalize(m, kind) }
  })

  return { ...base, kind, campaigns, platforms, audience, topAds }
}
