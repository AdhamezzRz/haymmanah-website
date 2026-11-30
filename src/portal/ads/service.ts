/**
 * Ads service — server only. The one place pages and API routes call.
 *
 *  - Connection: the Meta system-user token, stored encrypted in `_integrations`
 *    (or META_ACCESS_TOKEN in the environment, which wins).
 *  - Accounts: the `adaccounts` collection — which ad accounts we track and
 *    which client each belongs to, plus budget / target settings.
 *  - Reports: fetched live, cached in memory for 20 minutes per account+range
 *    (Meta rate-limits hard; nobody needs fresher than that for planning).
 */
import { store } from '../store'
import { sealText, openText } from '../auth'
import { fetchAccountReport, fetchPortfolioRow, listAdAccounts, whoAmI, MetaError, type MetaAccountListing } from './meta'
import { demoAccountReport, demoPortfolioRow, DEMO_PROFILES } from './demo'
import { accountInsights, worstTone, TONE_RANK } from './insights'
import { rangeInfo, riyadhToday } from './range'
import { emptyMetrics, finalize, RESULT_LABELS, type AccountInfo, type AccountReport, type AdPlatform, type PortfolioReport, type PortfolioRow, type RangeKey, type ResultKind } from './types'
import type { BaseRecord } from '../schema'

const PURPOSE = 'meta-token'
const TTL = 20 * 60_000

/* ── Connection ───────────────────────────────────────────────────── */

export interface MetaConnection { connected: boolean; source: 'env' | 'portal' | null; userName: string | null; connectedAt: string | null; connectedBy: string | null }

export async function metaToken(): Promise<string | null> {
  if (process.env.META_ACCESS_TOKEN) return process.env.META_ACCESS_TOKEN
  const rec = await store.get('_integrations', 'meta')
  if (!rec?.token) return null
  return openText(String(rec.token), PURPOSE)
}

export async function metaConnection(): Promise<MetaConnection> {
  if (process.env.META_ACCESS_TOKEN) return { connected: true, source: 'env', userName: null, connectedAt: null, connectedBy: null }
  const rec = await store.get('_integrations', 'meta')
  const ok = !!rec?.token && (await openText(String(rec.token), PURPOSE)) !== null
  return { connected: ok, source: ok ? 'portal' : null, userName: ok ? String(rec?.userName ?? '') || null : null, connectedAt: ok ? String(rec?.connectedAt ?? '') || null : null, connectedBy: ok ? String(rec?.connectedBy ?? '') || null : null }
}

/** Validates the token against Meta before saving it. Returns the accounts it can see. */
export async function connectMeta(token: string, byName: string): Promise<{ userName: string; accounts: MetaAccountListing[] }> {
  const t = token.trim()
  if (!/^[A-Za-z0-9_-]{40,600}$/.test(t)) throw new MetaError('هذا لا يبدو مفتاح وصول من Meta — انسخ المفتاح كاملاً (يبدأ عادة بـ EAA).')
  const me = await whoAmI(t)
  const accounts = await listAdAccounts(t)
  await store.upsert('_integrations', 'meta', { token: await sealText(t, PURPOSE), userName: me.name, connectedAt: new Date().toISOString(), connectedBy: byName })
  cache.clear()
  return { userName: me.name, accounts }
}

export async function disconnectMeta() {
  await store.remove('_integrations', 'meta')
  cache.clear()
}

export async function availableMetaAccounts(): Promise<MetaAccountListing[]> {
  const token = await metaToken()
  if (!token) throw new MetaError('لم يتم ربط Meta بعد.')
  return listAdAccounts(token)
}

/* ── Accounts we track ────────────────────────────────────────────── */

export async function trackedAccounts(): Promise<BaseRecord[]> {
  return (await store.list('adaccounts')).filter(r => r.status !== 'archived')
}

async function clientMap() {
  return new Map((await store.list('clients')).map(c => [c.id, c]))
}

function accountInfo(rec: BaseRecord, live: { name?: string; currency: string; status: AccountInfo['status']; statusLabel: string; amountSpent: number | null; spendCap: number | null; balance: number | null }, clients: Map<string, BaseRecord>): AccountInfo {
  const c = rec.client ? clients.get(String(rec.client)) : undefined
  return {
    id: rec.id,
    externalId: String(rec.externalId),
    name: String(rec.name || live.name || rec.externalId),
    platform: (rec.platform as AdPlatform) || 'meta',
    client: c ? { id: c.id, name: String(c.name), color: c.color ? String(c.color) : undefined } : null,
    currency: live.currency,
    status: live.status, statusLabel: live.statusLabel,
    amountSpent: live.amountSpent, spendCap: live.spendCap, balance: live.balance,
    monthlyBudget: Number(rec.monthlyBudget) || null,
    targetCpr: Number(rec.targetCpr) || null,
    demo: rec.demo === true || String(rec.externalId).startsWith('demo-'),
  }
}

const forcedKind = (rec: BaseRecord): ResultKind | null => (rec.resultKind && rec.resultKind !== 'auto' && String(rec.resultKind) in RESULT_LABELS ? rec.resultKind as ResultKind : null)

/* ── Cache ────────────────────────────────────────────────────────── */

const g = globalThis as unknown as { __hmAdsCache?: Map<string, { at: number; data: unknown }> }
const cache = (g.__hmAdsCache ??= new Map())

async function cached<T>(key: string, fresh: boolean, load: () => Promise<T>): Promise<T> {
  const hit = cache.get(key)
  if (!fresh && hit && Date.now() - hit.at < TTL) return hit.data as T
  try {
    const data = await load()
    cache.set(key, { at: Date.now(), data })
    return data
  } catch (e) {
    if (hit) return hit.data as T   // Meta hiccup: serve the last good numbers
    throw e
  }
}

/* ── Reports ──────────────────────────────────────────────────────── */

export async function accountReport(id: string, rangeKey: RangeKey, fresh = false): Promise<AccountReport | null> {
  const rec = await store.get('adaccounts', id)
  if (!rec) return null
  const range = rangeInfo(rangeKey)
  const clients = await clientMap()
  const ext = String(rec.externalId)
  const isDemo = rec.demo === true || ext.startsWith('demo-')
  const raw = await cached(`acct:${ext}:${range.since}:${range.until}:${forcedKind(rec) ?? ''}`, fresh, async () => {
    if (isDemo) return demoAccountReport(ext, range, riyadhToday(), forcedKind(rec))
    const token = await metaToken()
    if (!token) throw new MetaError('لم يتم ربط Meta بعد — اربط حساب الأعمال من صفحة «أداء الإعلانات».')
    return fetchAccountReport(token, ext, range, forcedKind(rec))
  })
  const account = accountInfo(rec, raw.info, clients)
  const current = finalize(raw.current, raw.kind)
  const previous = finalize(raw.previous, raw.kind)
  const insights = accountInsights({ account, range, kind: raw.kind, current, previous, daily: raw.daily, campaigns: raw.campaigns })
  return {
    account, range, resultKind: raw.kind, current, previous,
    daily: raw.daily, campaigns: raw.campaigns, platforms: raw.platforms, audience: raw.audience, topAds: raw.topAds,
    insights, health: insights.length ? worstTone(insights) : 'good',
    fetchedAt: new Date().toISOString(),
  }
}

export async function portfolio(rangeKey: RangeKey, opts: { clientId?: string; fresh?: boolean } = {}): Promise<PortfolioReport> {
  const range = rangeInfo(rangeKey)
  const clients = await clientMap()
  let recs = await trackedAccounts()
  if (opts.clientId) recs = recs.filter(r => r.client === opts.clientId)
  const token = await metaToken()
  const today = riyadhToday()

  const rows: PortfolioRow[] = await Promise.all(recs.map(async (rec): Promise<PortfolioRow> => {
    const ext = String(rec.externalId)
    const isDemo = rec.demo === true || ext.startsWith('demo-')
    try {
      const raw = await cached(`row:${ext}:${range.since}:${range.until}`, !!opts.fresh, async () => {
        if (isDemo) return demoPortfolioRow(DEMO_PROFILES[ext] ? ext : 'demo-1', range, today)
        if (!token) throw new MetaError('لم يتم ربط Meta بعد.')
        return fetchPortfolioRow(token, ext, range)
      })
      const kind = forcedKind(rec) ?? raw.kind
      const account = accountInfo(rec, raw.info, clients)
      const current = finalize(raw.current, kind)
      const previous = finalize(raw.previous, kind)
      const ins = accountInsights({ account, range, kind, current, previous, daily: raw.daily })
      return { account, resultKind: kind, current, previous, dailySpend: raw.daily.map(d => d.spend), health: ins.length ? worstTone(ins) : 'good', headline: ins[0] ?? null }
    } catch (e) {
      const account = accountInfo(rec, { currency: 'SAR', status: 'other', statusLabel: '—', amountSpent: null, spendCap: null, balance: null }, clients)
      const empty = finalize(emptyMetrics(), 'clicks')
      return { account, resultKind: 'clicks', current: empty, previous: empty, dailySpend: [], health: 'bad', headline: null, error: (e as Error).message }
    }
  }))

  rows.sort((a, b) => TONE_RANK[b.health] - TONE_RANK[a.health] || b.current.spend - a.current.spend)

  const byCur = new Map<string, PortfolioReport['totals'][number]>()
  for (const r of rows) {
    if (r.error) continue
    const t = byCur.get(r.account.currency) ?? { currency: r.account.currency, spend: 0, prevSpend: 0, impressions: 0, clicks: 0, purchaseValue: 0, purchaseSpend: 0, accounts: 0 }
    t.spend += r.current.spend; t.prevSpend += r.previous.spend; t.impressions += r.current.impressions; t.clicks += r.current.clicks; t.purchaseValue += r.current.purchaseValue; if (r.current.purchaseValue > 0) t.purchaseSpend += r.current.spend; t.accounts++
    byCur.set(r.account.currency, t)
  }

  const alerts = rows.flatMap(r => {
    if (r.error) return [{ id: `err:${r.account.id}`, tone: 'bad' as const, title: 'تعذّر جلب بيانات الحساب', body: r.error, accountId: r.account.id, accountName: r.account.name }]
    return r.headline && (r.headline.tone === 'bad' || r.headline.tone === 'warn') ? [{ ...r.headline, accountId: r.account.id, accountName: r.account.name }] : []
  })

  return {
    range, rows,
    totals: [...byCur.values()].sort((a, b) => b.spend - a.spend),
    alerts,
    connected: !!token,
    fetchedAt: new Date().toISOString(),
  }
}

/* ── Linking accounts ─────────────────────────────────────────────── */

export async function linkAccounts(items: { externalId: string; name: string; client?: string | null }[], userId: string): Promise<number> {
  const existing = new Map((await store.list('adaccounts')).map(r => [String(r.externalId), r]))
  let n = 0
  for (const it of items) {
    const ext = String(it.externalId).replace(/^act_/, '')
    if (!/^\d{5,25}$/.test(ext)) continue
    const prev = existing.get(ext)
    if (prev) await store.update('adaccounts', prev.id, { name: it.name || prev.name, client: it.client ?? prev.client ?? '', status: 'active' })
    else await store.insert('adaccounts', { name: it.name, platform: 'meta', externalId: ext, client: it.client ?? '', status: 'active', resultKind: 'auto', createdBy: userId })
    n++
  }
  cache.clear()
  return n
}

/** Demo accounts, linked to demo clients when those exist. */
export async function seedAdsDemo(userId: string): Promise<number> {
  const clients = await store.list('clients')
  const find = (needle: string) => clients.find(c => String(c.name).includes(needle))?.id ?? ''
  const links: Record<string, string> = { 'demo-1': find('الديوان'), 'demo-2': find('المسار'), 'demo-3': '', 'demo-4': find('الروابي') }
  const have = new Set((await store.list('adaccounts')).map(r => String(r.externalId)))
  let n = 0
  for (const [ext, p] of Object.entries(DEMO_PROFILES)) {
    if (have.has(ext)) continue
    await store.insert('adaccounts', {
      name: `${p.name} (تجريبي)`, platform: 'meta', externalId: ext, client: links[ext], status: 'active', resultKind: 'auto',
      monthlyBudget: ext === 'demo-1' ? 12000 : ext === 'demo-3' ? 24000 : undefined,
      targetCpr: ext === 'demo-2' ? 45 : undefined,
      demo: true, createdBy: userId,
    })
    n++
  }
  cache.clear()
  return n
}

export function clearAdsCache() { cache.clear() }
