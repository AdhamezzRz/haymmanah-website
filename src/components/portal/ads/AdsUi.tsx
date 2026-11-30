'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { Icon } from '../Icon'
import { RANGES, delta, type Insight, type RangeKey, type Tone } from '@/portal/ads/types'

/* ── formatting ───────────────────────────────────────────────────── */

const nf = (d: number) => new Intl.NumberFormat('ar-SA-u-nu-latn', { maximumFractionDigits: d })
export const fmtInt = (v: number | null | undefined) => (v === null || v === undefined || !Number.isFinite(v) ? '—' : nf(0).format(v))
export const fmtDec = (v: number | null | undefined, d = 2) => (v === null || v === undefined || !Number.isFinite(v) ? '—' : nf(d).format(v))
export const fmtPct = (v: number | null | undefined) => (v === null || v === undefined ? '—' : `${nf(2).format(v)}٪`)
export const curLabel = (c: string) => (c === 'SAR' ? 'ر.س' : c)
export function fmtCur(v: number | null | undefined, c = 'SAR', compact = false) {
  if (v === null || v === undefined || !Number.isFinite(v)) return '—'
  if (compact && Math.abs(v) >= 10_000) return `${nf(1).format(v / 1000)} ألف ${curLabel(c)}`
  return `${nf(v >= 100 ? 0 : 2).format(v)} ${curLabel(c)}`
}
export function fmtShort(v: number) {
  const a = Math.abs(v)
  if (a >= 1_000_000) return `${nf(1).format(v / 1_000_000)} م`
  if (a >= 10_000) return `${nf(0).format(v / 1000)} ألف`
  return nf(0).format(v)
}
export const shortDate = (iso: string) => new Intl.DateTimeFormat('ar-SA-u-nu-latn-ca-gregory', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(`${iso}T00:00:00Z`))

/* ── fetch hook with range + refresh ──────────────────────────────── */

export function useAdsData<T>(url: string) {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const seq = useRef(0)
  const load = useCallback(async (fresh = false) => {
    const n = ++seq.current
    setLoading(true); setError(null)
    try {
      const res = await fetch(`${url}${url.includes('?') ? '&' : '?'}${fresh ? 'fresh=1' : ''}`, { cache: 'no-store' })
      const body = await res.json().catch(() => ({}))
      if (n !== seq.current) return
      if (res.status === 401) { window.location.href = '/portal/login'; return }
      if (!res.ok) throw new Error(body.error ?? 'تعذّر جلب البيانات')
      setData(body as T)
    } catch (e) {
      if (n === seq.current) setError((e as Error).message)
    } finally {
      if (n === seq.current) setLoading(false)
    }
  }, [url])
  useEffect(() => { load() }, [load])
  return { data, error, loading, reload: load }
}

/** Remembered per device so the team keeps their usual window. */
export function useRange(): [RangeKey, (r: RangeKey) => void] {
  const [range, setRange] = useState<RangeKey>('30d')
  useEffect(() => { try { const v = localStorage.getItem('hm-ads-range'); if (v && RANGES.some(r => r.key === v)) setRange(v as RangeKey) } catch { /* ignore */ } }, [])
  const set = (r: RangeKey) => { setRange(r); try { localStorage.setItem('hm-ads-range', r) } catch { /* ignore */ } }
  return [range, set]
}

export function RangePicker({ value, onChange }: { value: RangeKey; onChange: (r: RangeKey) => void }) {
  return (
    <div className="pt-seg ad-range" role="radiogroup" aria-label="الفترة">
      {RANGES.map(r => (
        <button key={r.key} type="button" role="radio" aria-checked={value === r.key} aria-pressed={value === r.key} onClick={() => onChange(r.key)}>{r.label}</button>
      ))}
    </div>
  )
}

/* ── change vs previous period ────────────────────────────────────── */

/** `neutral`: direction isn't good or bad by itself (e.g. spend) — show it without praise or alarm. */
export function Delta({ cur, prev, invert, neutral, size = 'sm' }: { cur: number | null; prev: number | null; invert?: boolean; neutral?: boolean; size?: 'sm' | 'md' }) {
  const d = delta(cur, prev)
  if (d === null) return <span className="ad-delta" data-tone="flat" data-size={size} title="لا توجد فترة سابقة للمقارنة">—</span>
  const flat = Math.abs(d) < 1
  const good = invert ? d < 0 : d > 0
  const tone = flat || neutral ? 'flat' : good ? 'good' : 'bad'
  return (
    <span className="ad-delta" data-tone={tone} data-size={size} title="مقارنة بالفترة السابقة بنفس الطول">
      {!flat && <Icon name={d > 0 ? 'trendUp' : 'trendDown'} size={size === 'md' ? 15 : 13} />}
      {flat ? 'ثابت' : `${nf(0).format(Math.abs(d))}٪`}
    </span>
  )
}

/* ── sparkline (single series, emphasised endpoint) ───────────────── */

export function Sparkline({ values, height = 40, label }: { values: number[]; height?: number; label: string }) {
  if (values.length < 2 || values.every(v => v === 0)) return <div className="ad-spark ad-spark-empty" style={{ height }} aria-label={`${label}: لا يوجد صرف`} />
  const max = Math.max(...values) || 1
  const n = values.length
  // RTL time: oldest on the right
  const pts = values.map((v, i) => [100 - (i / (n - 1)) * 100, 95 - (v / max) * 85] as const)
  const line = pts.map(p => `${p[0]},${p[1]}`).join(' ')
  const last = pts[n - 1]
  return (
    <svg className="ad-spark" viewBox="0 0 100 100" preserveAspectRatio="none" style={{ height }} role="img" aria-label={label}>
      <polygon points={`${pts[0][0]},100 ${line} ${last[0]},100`} fill="var(--viz-1)" opacity="0.12" />
      <polyline points={line} fill="none" stroke="var(--viz-1)" strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
      <circle cx={last[0]} cy={last[1]} r="3.2" fill="var(--viz-1)" stroke="var(--pt-panel)" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
    </svg>
  )
}

/* ── status ───────────────────────────────────────────────────────── */

export const TONE_META: Record<Tone, { label: string; icon: string }> = {
  bad: { label: 'يحتاج تدخل', icon: 'alert' },
  warn: { label: 'انتبه', icon: 'alert' },
  good: { label: 'ممتاز', icon: 'check' },
  info: { label: 'معلومة', icon: 'sparkles' },
}

export function HealthChip({ tone }: { tone: Tone }) {
  const m = TONE_META[tone]
  return <span className="ad-health" data-tone={tone}><Icon name={m.icon} size={13} /> {tone === 'good' ? 'بصحة جيدة' : m.label}</span>
}

export function InsightCard({ insight, action }: { insight: Insight; action?: React.ReactNode }) {
  return (
    <article className="ad-insight" data-tone={insight.tone}>
      <span className="ad-insight-ico" aria-hidden="true"><Icon name={TONE_META[insight.tone].icon} size={16} /></span>
      <div style={{ minWidth: 0 }}>
        <h4 className="ad-insight-title">{insight.title}</h4>
        <p className="ad-insight-body">{insight.body}</p>
        {action}
      </div>
    </article>
  )
}

export function AdsSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="ad-skel" aria-busy="true" aria-label="جارٍ تحميل الأرقام من Meta">
      <div className="pt-grid pt-grid-4">{[0, 1, 2, 3].map(i => <div key={i} className="pt-card ad-skel-block" style={{ height: 118 }} />)}</div>
      {Array.from({ length: rows }).map((_, i) => <div key={i} className="pt-card ad-skel-block" style={{ height: 180 }} />)}
    </div>
  )
}

export function Updated({ at, loading, onRefresh }: { at?: string; loading: boolean; onRefresh: () => void }) {
  const t = at ? new Intl.DateTimeFormat('ar-SA-u-nu-latn', { timeZone: 'Asia/Riyadh', hour: 'numeric', minute: '2-digit' }).format(new Date(at)) : null
  return (
    <button type="button" className="pt-btn pt-btn-ghost pt-btn-sm" onClick={onRefresh} disabled={loading} title="جلب أحدث الأرقام من Meta الآن">
      <Icon name="refresh" size={14} className={loading ? 'ad-spin' : undefined} /> {loading ? 'جارٍ التحديث…' : t ? `آخر تحديث ${t}` : 'تحديث'}
    </button>
  )
}
