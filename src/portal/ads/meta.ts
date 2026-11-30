/**
 * Meta (Facebook / Instagram) Marketing API client — server only.
 *
 * Read-only. Authenticates with a Business "system user" token (ads_read +
 * business_management), which never expires and only sees the ad accounts the
 * owner assigned to that system user in Business Settings.
 *
 * Every number is normalised into `Metrics` (see ./types). Money from the
 * insights endpoint is already in account-currency units ("123.45"); account
 * fields like amount_spent / spend_cap / balance are in minor units (halalas).
 */
import { createHmac } from 'crypto'
import {
  emptyMetrics, finalize, pickResultKind,
  type Metrics, type ResultKind, type DailyPoint, type CampaignRow, type AdRow, type SplitRow, type AudienceRow, type RangeInfo, type AccountInfo,
} from './types'

const VERSION = process.env.META_GRAPH_VERSION || 'v23.0'
const BASE = `https://graph.facebook.com/${VERSION}`

export class MetaError extends Error {
  code: number
  constructor(message: string, code = 0) { super(message); this.code = code }
}

/** Arabic, actionable versions of the Graph errors people actually hit. */
function explain(code: number, subcode: number | undefined, raw: string): string {
  if (code === 190) return 'مفتاح الربط منتهي أو غير صالح — أنشئ مفتاحاً جديداً من إعدادات الأعمال (System User) وألصقه مرة أخرى.'
  if (code === 4 || code === 17 || code === 32 || code === 613 || code === 80004) return 'تجاوزنا حدّ الطلبات المسموح من Meta مؤقتاً — حاول بعد دقائق.'
  if (code === 10 || code === 200 || code === 294) return 'المفتاح لا يملك صلاحية قراءة هذا الحساب. تأكد أن الحساب الإعلاني مُسند لمستخدم النظام بصلاحية «عرض الأداء» وأن المفتاح فيه ads_read.'
  if (code === 100 && subcode === 33) return 'الحساب الإعلاني غير موجود أو لم يعد مُسنداً لمستخدم النظام.'
  if (code === 2 || code === 1) return 'خدمة Meta لا تستجيب الآن — حاول بعد قليل.'
  return `خطأ من Meta: ${raw}`
}

async function graph<T>(token: string, path: string, params: Record<string, string | number | undefined> = {}): Promise<T> {
  const url = new URL(path.startsWith('http') ? path : `${BASE}${path}`)
  for (const [k, v] of Object.entries(params)) if (v !== undefined) url.searchParams.set(k, String(v))
  // Required when the app has "Require app secret" on; harmless otherwise.
  if (process.env.META_APP_SECRET && !url.searchParams.has('appsecret_proof')) {
    url.searchParams.set('appsecret_proof', createHmac('sha256', process.env.META_APP_SECRET).update(token).digest('hex'))
  }
  let res: Response
  try {
    res = await fetch(url, { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store', signal: AbortSignal.timeout(25_000) })
  } catch {
    throw new MetaError('تعذّر الاتصال بخوادم Meta — تحقق من اتصال الخادم بالإنترنت وحاول مجدداً.')
  }
  const body = await res.json().catch(() => ({})) as { error?: { message?: string; code?: number; error_subcode?: number } }
  if (!res.ok || body.error) {
    const e = body.error ?? {}
    throw new MetaError(explain(e.code ?? 0, e.error_subcode, e.message ?? `HTTP ${res.status}`), e.code ?? res.status)
  }
  return body as T
}

/** Follow `paging.next` up to a sane page limit. */
async function all<T>(token: string, path: string, params: Record<string, string | number | undefined>, maxPages = 10): Promise<T[]> {
  const out: T[] = []
  let page = await graph<{ data: T[]; paging?: { next?: string } }>(token, path, params)
  out.push(...(page.data ?? []))
  for (let i = 1; i < maxPages && page.paging?.next; i++) {
    page = await graph(token, page.paging.next)
    out.push(...(page.data ?? []))
  }
  return out
}

/* ── Who is this token? ───────────────────────────────────────────── */

export interface MetaAccountListing {
  externalId: string
  name: string
  currency: string
  status: AccountInfo['status']
  statusLabel: string
  business: string | null
  amountSpent: number | null
}

const ACCOUNT_STATUS: Record<number, [AccountInfo['status'], string]> = {
  1: ['active', 'نشط'],
  2: ['disabled', 'معطّل من Meta'],
  3: ['unsettled', 'عليه مبالغ غير مسددة'],
  7: ['review', 'قيد مراجعة المخاطر'],
  8: ['unsettled', 'بانتظار التسوية'],
  9: ['review', 'في فترة سماح'],
  100: ['closed', 'بانتظار الإغلاق'],
  101: ['closed', 'مغلق'],
}
export const accountStatus = (n: unknown): [AccountInfo['status'], string] => ACCOUNT_STATUS[Number(n)] ?? ['other', 'حالة غير معروفة']

const minor = (v: unknown): number | null => (v === undefined || v === null || v === '' ? null : Number(v) / 100)

export async function whoAmI(token: string): Promise<{ id: string; name: string }> {
  return graph(token, '/me', { fields: 'id,name' })
}

export async function listAdAccounts(token: string): Promise<MetaAccountListing[]> {
  const rows = await all<Record<string, unknown>>(token, '/me/adaccounts', {
    fields: 'name,account_id,currency,account_status,amount_spent,business{name}',
    limit: 200,
  })
  return rows.map(r => {
    const [status, statusLabel] = accountStatus(r.account_status)
    return {
      externalId: String(r.account_id),
      name: String(r.name ?? r.account_id),
      currency: String(r.currency ?? 'SAR'),
      status, statusLabel,
      business: (r.business as { name?: string } | undefined)?.name ?? null,
      amountSpent: minor(r.amount_spent),
    }
  }).sort((a, b) => a.name.localeCompare(b.name, 'ar'))
}

/* ── Insights parsing ─────────────────────────────────────────────── */

type Action = { action_type: string; value: string }
type InsightRow = Record<string, unknown> & { actions?: Action[]; action_values?: Action[] }

const num = (v: unknown) => { const n = Number(v); return Number.isFinite(n) ? n : 0 }

function pick(list: Action[] | undefined, keys: string[]): number {
  if (!list) return 0
  for (const k of keys) {
    const hit = list.find(a => a.action_type === k)
    if (hit) return num(hit.value)
  }
  return 0
}

// Meta reports the same purchase under several names; take the first that exists.
const PURCHASE = ['omni_purchase', 'purchase', 'offsite_conversion.fb_pixel_purchase', 'onsite_web_purchase']
const LEAD = ['lead', 'onsite_conversion.lead_grouped', 'offsite_conversion.fb_pixel_lead', 'leadgen_grouped']
const MESSAGES = ['onsite_conversion.messaging_conversation_started_7d', 'onsite_conversion.total_messaging_connection']
const INSTALLS = ['omni_app_install', 'mobile_app_install', 'app_install']
const LANDING = ['landing_page_view', 'omni_landing_page_view']
const VIDEO = ['video_view']

export function metricsFrom(r: InsightRow | undefined): Metrics {
  const m = emptyMetrics()
  if (!r) return m
  m.spend = num(r.spend)
  m.impressions = num(r.impressions)
  m.reach = num(r.reach)
  m.frequency = num(r.frequency)
  m.clicks = num(r.inline_link_clicks)
  m.purchases = pick(r.actions, PURCHASE)
  m.purchaseValue = pick(r.action_values, PURCHASE)
  m.leads = pick(r.actions, LEAD)
  m.messages = pick(r.actions, MESSAGES)
  m.installs = pick(r.actions, INSTALLS)
  m.landingViews = pick(r.actions, LANDING)
  m.videoViews = pick(r.actions, VIDEO)
  return m
}

const BASE_FIELDS = 'spend,impressions,reach,frequency,inline_link_clicks,actions,action_values'

/** What a campaign is trying to get, by objective (new ODAX names and legacy ones). */
const OBJECTIVES: Record<string, [string, ResultKind[]]> = {
  OUTCOME_SALES: ['مبيعات', ['purchases', 'messages', 'leads', 'landingViews']],
  OUTCOME_LEADS: ['عملاء محتملون', ['leads', 'messages', 'purchases']],
  OUTCOME_ENGAGEMENT: ['تفاعل / رسائل', ['messages', 'videoViews', 'clicks']],
  OUTCOME_TRAFFIC: ['زيارات', ['landingViews', 'clicks']],
  OUTCOME_AWARENESS: ['وعي ووصول', ['reach']],
  OUTCOME_APP_PROMOTION: ['ترويج تطبيق', ['installs', 'clicks']],
  CONVERSIONS: ['تحويلات', ['purchases', 'leads', 'landingViews']],
  MESSAGES: ['رسائل', ['messages']],
  LEAD_GENERATION: ['عملاء محتملون', ['leads']],
  LINK_CLICKS: ['زيارات', ['clicks']],
  REACH: ['وصول', ['reach']],
  BRAND_AWARENESS: ['وعي', ['reach']],
  VIDEO_VIEWS: ['مشاهدات فيديو', ['videoViews']],
  POST_ENGAGEMENT: ['تفاعل', ['clicks']],
  APP_INSTALLS: ['تثبيت تطبيق', ['installs']],
  PRODUCT_CATALOG_SALES: ['مبيعات الكتالوج', ['purchases']],
}

export function objectiveInfo(objective: string, m: Metrics): { label: string; kind: ResultKind } {
  const o = OBJECTIVES[objective]
  if (!o) return { label: objective ? objective.toLowerCase().replace(/_/g, ' ') : '—', kind: pickResultKind(m) }
  const kind = o[1].find(k => k === 'reach' || (m as unknown as Record<string, number>)[k] > 0) ?? o[1][0]
  return { label: o[0], kind }
}

function campaignStatus(effective: string): [CampaignRow['status'], string] {
  switch (effective) {
    case 'ACTIVE': return ['active', 'تعمل']
    case 'PAUSED': case 'CAMPAIGN_PAUSED': case 'ADSET_PAUSED': return ['paused', 'متوقفة']
    case 'WITH_ISSUES': case 'DISAPPROVED': return ['issue', 'فيها مشكلة']
    case 'IN_PROCESS': case 'PENDING_REVIEW': return ['other', 'قيد المراجعة']
    case 'ARCHIVED': case 'DELETED': return ['ended', 'مؤرشفة']
    case 'PENDING_BILLING_INFO': return ['issue', 'بانتظار الدفع']
    default: return ['other', effective || '—']
  }
}

const timeRange = (since: string, until: string) => JSON.stringify({ since, until })

/* ── Reports ──────────────────────────────────────────────────────── */

export interface MetaAccountRaw {
  name: string; currency: string; status: AccountInfo['status']; statusLabel: string
  amountSpent: number | null; spendCap: number | null; balance: number | null
}

export async function fetchAccountInfo(token: string, externalId: string): Promise<MetaAccountRaw> {
  const r = await graph<Record<string, unknown>>(token, `/act_${externalId}`, { fields: 'name,currency,account_status,amount_spent,spend_cap,balance' })
  const [status, statusLabel] = accountStatus(r.account_status)
  const cap = minor(r.spend_cap)
  return { name: String(r.name ?? externalId), currency: String(r.currency ?? 'SAR'), status, statusLabel, amountSpent: minor(r.amount_spent), spendCap: cap && cap > 0 ? cap : null, balance: minor(r.balance) }
}

async function totals(token: string, externalId: string, since: string, until: string): Promise<Metrics> {
  const rows = await all<InsightRow>(token, `/act_${externalId}/insights`, { fields: BASE_FIELDS, time_range: timeRange(since, until), level: 'account' }, 1)
  return metricsFrom(rows[0])
}

async function daily(token: string, externalId: string, range: RangeInfo, kind: ResultKind | null): Promise<{ points: DailyPoint[]; rows: Metrics[] }> {
  const rows = await all<InsightRow>(token, `/act_${externalId}/insights`, { fields: BASE_FIELDS + ',date_start', time_range: timeRange(range.since, range.until), time_increment: 1, level: 'account', limit: 100 }, 5)
  const byDate = new Map(rows.map(r => [String(r.date_start), metricsFrom(r)]))
  const points: DailyPoint[] = []
  const ms: Metrics[] = []
  for (let d = new Date(`${range.since}T00:00:00Z`); d <= new Date(`${range.until}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + 1)) {
    const key = d.toISOString().slice(0, 10)
    const m = byDate.get(key) ?? emptyMetrics()
    ms.push(m)
    points.push({ date: key, spend: m.spend, clicks: m.clicks, impressions: m.impressions, results: kind ? finalize(m, kind).results : 0 })
  }
  return { points, rows: ms }
}

/** Light: what the portfolio grid needs. 3 calls. */
export async function fetchPortfolioRow(token: string, externalId: string, range: RangeInfo) {
  const [cur, prev, info] = await Promise.all([
    totals(token, externalId, range.since, range.until),
    totals(token, externalId, range.prevSince, range.prevUntil),
    fetchAccountInfo(token, externalId),
  ])
  const kind = pickResultKind(cur.spend > 0 ? cur : prev)
  const d = await daily(token, externalId, range, kind)
  return { info, kind, current: cur, previous: prev, daily: d.points }
}

/** Full: everything the account page shows. ~8 calls in parallel. */
export async function fetchAccountReport(token: string, externalId: string, range: RangeInfo, forcedKind: ResultKind | null) {
  const tr = timeRange(range.since, range.until)
  const [info, cur, prev, campaignsInsights, campaignsMeta, platforms, audience, adsInsights] = await Promise.all([
    fetchAccountInfo(token, externalId),
    totals(token, externalId, range.since, range.until),
    totals(token, externalId, range.prevSince, range.prevUntil),
    all<InsightRow>(token, `/act_${externalId}/insights`, { level: 'campaign', fields: BASE_FIELDS + ',campaign_id,campaign_name,objective', time_range: tr, limit: 200 }, 3),
    all<Record<string, unknown>>(token, `/act_${externalId}/campaigns`, { fields: 'id,name,effective_status,objective,daily_budget,lifetime_budget', limit: 200 }, 3),
    all<InsightRow>(token, `/act_${externalId}/insights`, { fields: BASE_FIELDS, breakdowns: 'publisher_platform', time_range: tr, limit: 50 }, 1),
    all<InsightRow>(token, `/act_${externalId}/insights`, { fields: BASE_FIELDS, breakdowns: 'age,gender', time_range: tr, limit: 100 }, 1),
    all<InsightRow>(token, `/act_${externalId}/insights`, { level: 'ad', fields: BASE_FIELDS + ',ad_id,ad_name,campaign_name,objective', time_range: tr, sort: 'spend_descending', limit: 8 }, 1),
  ])
  const kind = forcedKind ?? pickResultKind(cur.spend > 0 ? cur : prev)
  const d = await daily(token, externalId, range, kind)

  const meta = new Map(campaignsMeta.map(c => [String(c.id), c]))
  const campaigns: CampaignRow[] = campaignsInsights.map(r => {
    const id = String(r.campaign_id)
    const c = meta.get(id)
    const m = metricsFrom(r)
    const obj = objectiveInfo(String(r.objective ?? c?.objective ?? ''), m)
    const [status, statusLabel] = campaignStatus(String(c?.effective_status ?? ''))
    return {
      id, name: String(r.campaign_name ?? c?.name ?? id), status, statusLabel,
      objective: String(r.objective ?? ''), objectiveLabel: obj.label,
      dailyBudget: minor(c?.daily_budget), lifetimeBudget: minor(c?.lifetime_budget),
      resultKind: obj.kind, metrics: finalize(m, obj.kind),
    }
  }).sort((a, b) => b.metrics.spend - a.metrics.spend)

  const PLATFORM_LABELS: Record<string, string> = { facebook: 'فيسبوك', instagram: 'إنستقرام', audience_network: 'شبكة الجمهور', messenger: 'ماسنجر', threads: 'ثريدز' }
  const split: SplitRow[] = platforms.map(r => {
    const m = finalize(metricsFrom(r), kind)
    const key = String(r.publisher_platform)
    return { key, label: PLATFORM_LABELS[key] ?? key, spend: m.spend, impressions: m.impressions, clicks: m.clicks, results: m.results }
  }).sort((a, b) => b.spend - a.spend)

  const aud: AudienceRow[] = audience.map(r => {
    const m = finalize(metricsFrom(r), kind)
    const g = String(r.gender)
    return { age: String(r.age), gender: g === 'male' || g === 'female' ? g : 'unknown', spend: m.spend, impressions: m.impressions, results: m.results }
  })

  // creatives for the top ads (one batched call)
  let creatives: Record<string, { thumbnail_url?: string; image_url?: string; body?: string; title?: string }> = {}
  const adIds = adsInsights.map(r => String(r.ad_id)).filter(Boolean)
  if (adIds.length) {
    try {
      const res = await graph<Record<string, { creative?: { thumbnail_url?: string; image_url?: string; body?: string; title?: string } }>>(token, '/', { ids: adIds.join(','), fields: 'creative{thumbnail_url,image_url,body,title}' })
      creatives = Object.fromEntries(Object.entries(res).map(([k, v]) => [k, v.creative ?? {}]))
    } catch { /* thumbnails are a nice-to-have */ }
  }
  const topAds: AdRow[] = adsInsights.map(r => {
    const m = metricsFrom(r)
    const obj = objectiveInfo(String(r.objective ?? ''), m)
    const c = creatives[String(r.ad_id)] ?? {}
    return {
      id: String(r.ad_id), name: String(r.ad_name ?? r.ad_id), campaign: String(r.campaign_name ?? ''),
      thumbnail: c.image_url || c.thumbnail_url || null, body: c.body || c.title || null,
      resultKind: obj.kind, metrics: finalize(m, obj.kind),
    }
  })

  return { info, kind, current: cur, previous: prev, daily: d.points, campaigns, platforms: split, audience: aud, topAds }
}
