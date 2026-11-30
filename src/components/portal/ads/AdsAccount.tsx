'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { Icon } from '../Icon'
import { ChartCard, Donut, Columns, Trend, Meter, GuideContext, VIZ } from '../charts'
import { RESULT_LABELS, type AccountReport, type AdRow, type AudienceRow, type CampaignRow, type Metrics } from '@/portal/ads/types'
import { useAdsData, useRange, RangePicker, Delta, HealthChip, InsightCard, AdsSkeleton, Updated, fmtCur, fmtInt, fmtDec, fmtPct, fmtShort, shortDate } from './AdsUi'

export function AdsAccount({ id }: { id: string }) {
  const [range, setRange] = useRange()
  const { data, error, loading, reload } = useAdsData<AccountReport>(`/api/portal/ads/accounts/${id}?range=${range}`)
  const [guide, setGuide] = useState(false)

  return (
    <GuideContext.Provider value={guide}>
      <Link href="/portal/ads" className="ad-back"><Icon name="chevronRight" size={16} /> كل الحسابات</Link>

      {data ? <Header r={data} /> : <div className="pt-page-head"><div><div className="pt-eyebrow">حساب إعلاني</div><h1 className="pt-h1">…</h1></div></div>}

      <div className="ad-toolbar">
        <RangePicker value={range} onChange={setRange} />
        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
          <label className="pt-guide-toggle"><span className="pt-switch"><input type="checkbox" checked={guide} onChange={e => setGuide(e.target.checked)} /></span> اشرح لي الأرقام</label>
          <Updated at={data?.fetchedAt} loading={loading} onRefresh={() => reload(true)} />
        </div>
      </div>

      {error && <div className="pt-banner" role="alert"><Icon name="alert" /> {error}</div>}
      {!data && loading ? <AdsSkeleton rows={4} /> : data ? <Body r={data} loading={loading} /> : null}
    </GuideContext.Provider>
  )
}

function Header({ r }: { r: AccountReport }) {
  const a = r.account
  return (
    <div className="pt-page-head">
      <div style={{ display: 'flex', gap: '1rem', alignItems: 'flex-start' }}>
        <span className="ad-client-mark ad-client-mark-lg" style={{ background: a.client?.color ?? 'var(--viz-other)' }} aria-hidden="true">{(a.client?.name ?? a.name).trim().charAt(0)}</span>
        <div>
          <div className="pt-eyebrow">{a.client ? <Link href={`/portal/clients/${a.client.id}`}>{a.client.name}</Link> : 'غير مربوط بعميل'} · Meta{a.demo ? ' · تجريبي' : ''}</div>
          <h1 className="pt-h1">{a.name}</h1>
          <div className="ad-head-meta">
            <HealthChip tone={r.health} />
            <span className="ad-status" data-status={a.status}><i className="pt-dot" />الحساب {a.statusLabel}</span>
            {!a.demo && <span className="pt-dim" dir="ltr">act_{a.externalId}</span>}
          </div>
        </div>
      </div>
      <div className="ad-head-actions">
        <Link href={`/portal/ads/${a.id}/report?range=${r.range.key}`} className="pt-btn pt-btn-primary" target="_blank"><Icon name="print" /> تقرير للعميل</Link>
        {!a.demo && <a href={`https://adsmanager.facebook.com/adsmanager/manage/campaigns?act=${a.externalId}`} target="_blank" rel="noopener noreferrer" className="pt-btn"><Icon name="external" /> مدير الإعلانات</a>}
        <Link href={`/portal/adaccounts/${a.id}`} className="pt-btn pt-btn-ghost"><Icon name="settings" /> الإعدادات</Link>
      </div>
    </div>
  )
}

function Body({ r, loading }: { r: AccountReport; loading: boolean }) {
  const a = r.account
  const c = r.current, p = r.previous
  const L = RESULT_LABELS[r.resultKind]
  const money = (v: number | null) => fmtCur(v, a.currency)
  const pace = a.monthlyBudget && r.range.key === 'this_month' ? (() => {
    const now = new Date()
    const day = Number(new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Riyadh', day: '2-digit' }).format(now))
    const dim = r.range.days > 0 ? new Date(Date.UTC(Number(r.range.since.slice(0, 4)), Number(r.range.since.slice(5, 7)), 0)).getUTCDate() : 30
    return { used: (c.spend / a.monthlyBudget) * 100, expected: (day / dim) * 100, projected: (c.spend / Math.max(1, day)) * dim }
  })() : null

  return (
    <div className="ad-stack" data-loading={loading}>
      <section className="pt-card ad-summary">
        <span className="ad-summary-ico" aria-hidden="true"><Icon name="sparkles" size={20} /></span>
        <div>
          <h2 className="ad-summary-title">الخلاصة</h2>
          <p className="ad-summary-text">{summary(r)}</p>
        </div>
      </section>

      <div className="ad-kpis">
        <K label="الإنفاق" v={money(c.spend)} cur={c.spend} prev={p.spend} neutral hint="المبلغ المصروف فعلاً في الفترة." />
        <K label={L.many} v={fmtInt(c.results)} cur={c.results} prev={p.results} hint={`عدد ${L.many} التي جاءت من الإعلانات حسب Meta.`} strong />
        <K label={L.cost} v={money(c.costPerResult)} cur={c.costPerResult} prev={p.costPerResult} invert hint={`الإنفاق ÷ ${L.many}. كلما قلّ أفضل.`} strong />
        {c.purchases > 0
          ? <K label="العائد على الإنفاق" v={c.roas !== null ? `${fmtDec(c.roas)}×` : '—'} cur={c.roas} prev={p.roas} hint="قيمة المبيعات ÷ الإنفاق. ٣× = كل ريال رجع ٣ ريالات." />
          : <K label="الوصول" v={fmtShort(c.reach)} cur={c.reach} prev={p.reach} hint="عدد الأشخاص المختلفين الذين شاهدوا الإعلانات." />}
        <K label="نسبة النقر" v={fmtPct(c.ctr)} cur={c.ctr} prev={p.ctr} hint="من كل ١٠٠ ظهور كم نقرة على الرابط. المعتاد ١–٢٪." />
        <K label="تكلفة النقرة" v={money(c.cpc)} cur={c.cpc} prev={p.cpc} invert hint="الإنفاق ÷ نقرات الرابط." />
        <K label="تكلفة الألف ظهور" v={money(c.cpm)} cur={c.cpm} prev={p.cpm} invert hint="كم ندفع لكل ١٠٠٠ ظهور (CPM) — يرتفع في المواسم والمنافسة." />
        <K label="التكرار" v={`${fmtDec(c.frequency, 1)} مرة`} cur={c.frequency} prev={p.frequency} invert hint="متوسط عدد مرات رؤية الشخص الواحد للإعلانات. فوق ٣٫٥ يبدأ الملل." />
      </div>

      {r.insights.length > 0 && (
        <section>
          <h2 className="ad-h2"><Icon name="sparkles" size={18} /> ماذا تقول الأرقام؟</h2>
          <div className="ad-insights-grid">{r.insights.map(i => <InsightCard key={i.id} insight={i} />)}</div>
        </section>
      )}

      {pace && (
        <section className="pt-card pt-card-pad ad-pace">
          <div className="ad-pace-head"><strong>ميزانية الشهر</strong><span className="pt-muted">{money(c.spend)} من {money(a.monthlyBudget)}</span></div>
          <Meter value={Math.round(pace.used)} target={Math.round(pace.expected)} caption={`مضى ${fmtInt(pace.expected)}٪ من الشهر وصُرف ${fmtInt(pace.used)}٪ من الميزانية — المتوقع بنهاية الشهر ${money(pace.projected)}`} />
        </section>
      )}

      <div className="pt-grid pt-grid-half">
        <ChartCard title="الإنفاق اليومي" icon="money"
          explain={{ what: 'كم صُرف كل يوم. الأيام الطويلة = عطلة نهاية الأسبوع أو رفع ميزانية.', example: 'هبوط مفاجئ للصفر يعني أن الحملات توقفت — رفض إعلان أو مشكلة دفع.' }}
          table={{ head: ['اليوم', 'الإنفاق', L.many], rows: r.daily.map(d => [shortDate(d.date), money(d.spend), fmtInt(d.results)]) }}>
          <Columns data={thin(r.daily).map(d => ({ key: d.date, label: shortDate(d.date), values: [Math.round(d.spend)] }))} series={[`الإنفاق (${a.currency === 'SAR' ? 'ر.س' : a.currency})`]} format={v => money(v)} />
        </ChartCard>
        <ChartCard title={`${L.many} يومياً`} icon="target"
          explain={{ what: `عدد ${L.many} كل يوم من الإعلانات.`, example: 'إذا الإنفاق ثابت و النتائج تنزل يوماً بعد يوم ← الإعلانات بدأت تتعب وتحتاج تجديداً.' }}>
          <Trend points={r.daily.map(d => ({ key: d.date, label: shortDate(d.date), value: d.results }))} format={fmtInt} unit={L.many} />
        </ChartCard>
      </div>

      <Campaigns rows={r.campaigns} account={c} kindLabel={L.cost} currency={a.currency} />

      {r.topAds.length > 0 && <TopAds ads={r.topAds} currency={a.currency} />}

      <div className="pt-grid pt-grid-half">
        <ChartCard title="أين ظهرت الإعلانات؟" icon="eye"
          explain={{ what: 'توزيع الإنفاق بين منصات Meta.', example: 'إنستقرام يأخذ ٦٠٪ ويجيب ٧٥٪ من النتائج ← هو الأكفأ لهذا العميل.' }}
          table={{ head: ['المنصة', 'الإنفاق', L.many], rows: r.platforms.map(s => [s.label, money(s.spend), fmtInt(s.results)]) }}>
          <Donut data={r.platforms.map(s => ({ key: s.key, label: s.label, value: Math.round(s.spend) }))} format={v => fmtCur(v, a.currency, true)} centerLabel="الإنفاق" />
        </ChartCard>
        <ChartCard title={`من يتفاعل؟ — ${L.many} حسب العمر والجنس`} icon="clients"
          explain={{ what: `كل خانة = ${L.many} من تلك الفئة. اللون الأغمق = أكثر.`, example: 'إذا أغلب النتائج من نساء ٢٥–٣٤، نقدر نركّز الميزانية والتصاميم عليهن.' }}
          table={{ head: ['العمر', 'نساء', 'رجال'], rows: ages(r.audience).map(g => [g.age, fmtInt(g.female), fmtInt(g.male)]) }}>
          <AudienceGrid rows={r.audience} />
        </ChartCard>
      </div>
    </div>
  )
}

/* one sentence that a client could read */
function summary(r: AccountReport): string {
  const a = r.account, c = r.current, p = r.previous
  const L = RESULT_LABELS[r.resultKind]
  if (c.spend === 0) return `لم يُصرف شيء على هذا الحساب خلال ${r.range.label}.`
  const pct = (x: number, y: number) => Math.round(Math.abs(((x - y) / y) * 100))
  let s = `خلال ${r.range.label} صرفنا ${fmtCur(c.spend, a.currency)}`
  s += r.resultKind === 'reach' ? ` ووصلنا إلى ${fmtInt(c.reach)} شخص` : ` وجاءت ${fmtInt(c.results)} ${L.many}${c.costPerResult !== null ? ` بتكلفة ${fmtCur(c.costPerResult, a.currency)} للواحدة` : ''}`
  if (p.results > 0 && r.resultKind !== 'reach') s += c.results >= p.results ? `، بزيادة ${fmtInt(pct(c.results, p.results))}٪ عن الفترة السابقة` : `، بانخفاض ${fmtInt(pct(c.results, p.results))}٪ عن الفترة السابقة`
  s += '.'
  if (c.roas !== null && c.purchases > 0) s += ` المبيعات المنسوبة للإعلانات ${fmtCur(c.purchaseValue, a.currency)} — كل ريال رجع ${fmtDec(c.roas)} ريال.`
  const best = [...r.campaigns].filter(x => x.metrics.costPerResult !== null && x.resultKind === r.resultKind && x.metrics.spend > c.spend * 0.05).sort((x, y) => x.metrics.costPerResult! - y.metrics.costPerResult!)[0]
  if (best && r.campaigns.length > 1) s += ` أكفأ حملة: «${best.name}».`
  return s
}

/* keep ≤ 31 columns readable: aggregate long ranges into weeks */
function thin(days: AccountReport['daily']) {
  if (days.length <= 31) return days
  const out: AccountReport['daily'] = []
  for (let i = 0; i < days.length; i += 7) {
    const w = days.slice(i, i + 7)
    out.push({ date: w[0].date, spend: w.reduce((s, d) => s + d.spend, 0), results: w.reduce((s, d) => s + d.results, 0), clicks: w.reduce((s, d) => s + d.clicks, 0), impressions: w.reduce((s, d) => s + d.impressions, 0) })
  }
  return out
}

function K({ label, v, cur, prev, invert, neutral, hint, strong }: { label: string; v: string; cur: number | null; prev: number | null; invert?: boolean; neutral?: boolean; hint: string; strong?: boolean }) {
  return (
    <div className="pt-card ad-kpi" data-strong={strong}>
      <span className="ad-kpi-label">{label}</span>
      <span className="ad-kpi-value">{v}</span>
      <span className="ad-kpi-foot"><Delta cur={cur} prev={prev} invert={invert} neutral={neutral} /> <span className="pt-dim">عن الفترة السابقة</span></span>
      <GuideContext.Consumer>{g => g ? <span className="pt-tile-explain">{hint}</span> : null}</GuideContext.Consumer>
    </div>
  )
}

/* ── Campaigns ────────────────────────────────────────────────────── */

type SortKey = 'spend' | 'results' | 'cpr' | 'ctr'

function Campaigns({ rows, account, kindLabel, currency }: { rows: CampaignRow[]; account: Metrics; kindLabel: string; currency: string }) {
  const [sort, setSort] = useState<SortKey>('spend')
  const [onlyActive, setOnlyActive] = useState(false)
  const sorted = useMemo(() => {
    const val = (c: CampaignRow) => sort === 'spend' ? c.metrics.spend : sort === 'results' ? c.metrics.results : sort === 'ctr' ? (c.metrics.ctr ?? -1) : (c.metrics.costPerResult ?? Number.POSITIVE_INFINITY)
    return rows.filter(c => !onlyActive || c.status === 'active').sort((a, b) => sort === 'cpr' ? val(a) - val(b) : val(b) - val(a))
  }, [rows, sort, onlyActive])
  const head = (k: SortKey, label: string) => (
    <th aria-sort={sort === k ? (k === 'cpr' ? 'ascending' : 'descending') : undefined} onClick={() => setSort(k)} title="رتّب حسب هذا العمود">{label}{sort === k ? ' ▾' : ''}</th>
  )
  return (
    <section className="pt-card">
      <header className="pt-card-head">
        <h3 className="pt-card-title"><Icon name="megaphone" size={16} /> الحملات ({fmtInt(rows.length)})</h3>
        <label className="pt-switch" style={{ fontSize: '0.86rem' }}><input type="checkbox" checked={onlyActive} onChange={e => setOnlyActive(e.target.checked)} /> العاملة فقط</label>
      </header>
      {rows.length === 0 ? <div className="pt-empty">لا توجد حملات صرفت في هذه الفترة.</div> : (
        <div className="pt-table-wrap" style={{ border: 0, borderRadius: 0, boxShadow: 'none' }}>
          <table className="pt-table ad-table">
            <thead><tr>
              <th style={{ cursor: 'default' }}>الحملة</th>
              {head('spend', 'الإنفاق')}
              {head('results', 'النتائج')}
              {head('cpr', 'تكلفة النتيجة')}
              {head('ctr', 'نسبة النقر')}
              <th style={{ cursor: 'default' }}>التكرار</th>
              <th style={{ cursor: 'default' }}>الميزانية</th>
            </tr></thead>
            <tbody>
              {sorted.map(c => {
                const same = c.resultKind !== 'reach' && account.costPerResult !== null && c.metrics.costPerResult !== null
                const vs = same ? ((c.metrics.costPerResult! - account.costPerResult!) / account.costPerResult!) * 100 : null
                const share = account.spend > 0 ? (c.metrics.spend / account.spend) * 100 : 0
                return (
                  <tr key={c.id} style={{ cursor: 'default' }}>
                    <td>
                      <div className="pt-title-cell">{c.name}</div>
                      <div className="pt-sub-cell"><span className="ad-cstatus" data-status={c.status}>{c.statusLabel}</span> · {c.objectiveLabel}</div>
                    </td>
                    <td className="pt-num">{fmtCur(c.metrics.spend, currency)}<div className="ad-share" title={`${fmtInt(share)}٪ من إنفاق الحساب`}><i style={{ width: `${Math.min(100, share)}%` }} /></div></td>
                    <td className="pt-num">{c.resultKind === 'reach' ? `${fmtShort(c.metrics.reach)} وصول` : `${fmtInt(c.metrics.results)} ${RESULT_LABELS[c.resultKind].many}`}</td>
                    <td className="pt-num">
                      {c.resultKind === 'reach' ? `${fmtCur(c.metrics.costPerResult, currency)} / ألف` : c.metrics.results === 0 && c.metrics.spend > 0 ? <span className="ad-bad-text">بدون نتائج</span> : fmtCur(c.metrics.costPerResult, currency)}
                      {vs !== null && Math.abs(vs) >= 10 && <div className="ad-vs" data-tone={vs < 0 ? 'good' : 'bad'}>{vs < 0 ? `أرخص ${fmtInt(-vs)}٪ من المتوسط` : `أغلى ${fmtInt(vs)}٪ من المتوسط`}</div>}
                    </td>
                    <td className="pt-num">{fmtPct(c.metrics.ctr)}</td>
                    <td className="pt-num" data-warn={c.metrics.frequency >= 3.5}>{fmtDec(c.metrics.frequency, 1)}</td>
                    <td className="pt-num pt-dim">{c.dailyBudget ? `${fmtCur(c.dailyBudget, currency)} / يوم` : c.lifetimeBudget ? `${fmtCur(c.lifetimeBudget, currency)} إجمالي` : '—'}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
      <p className="ad-foot-note">«{kindLabel}» تُحسب لكل حملة حسب هدفها: حملات الرسائل بالمحادثات، والمبيعات بالمشتريات، والوعي بتكلفة الألف وصول.</p>
    </section>
  )
}

/* ── Top ads gallery ──────────────────────────────────────────────── */

function TopAds({ ads, currency }: { ads: AdRow[]; currency: string }) {
  const ranked = ads.filter(x => x.metrics.costPerResult !== null && x.metrics.spend > 0)
  const bestId = ranked.length > 1 ? [...ranked].sort((a, b) => a.metrics.costPerResult! - b.metrics.costPerResult!)[0].id : null
  return (
    <section>
      <h2 className="ad-h2"><Icon name="content" size={18} /> أكثر الإعلانات صرفاً</h2>
      <div className="ad-ads">
        {ads.map((ad, i) => (
          <article key={ad.id} className="pt-card ad-ad" data-best={ad.id === bestId}>
            <div className="ad-ad-media" style={!ad.thumbnail ? { background: `linear-gradient(135deg, ${VIZ[i % 8]}, color-mix(in srgb, ${VIZ[i % 8]} 40%, var(--pt-panel)))` } : undefined}>
              {ad.thumbnail
                // eslint-disable-next-line @next/next/no-img-element
                ? <img src={ad.thumbnail} alt={`تصميم إعلان ${ad.name}`} loading="lazy" referrerPolicy="no-referrer" />
                : <span className="ad-ad-ph" aria-hidden="true"><Icon name="content" size={28} /></span>}
              {ad.id === bestId && <span className="ad-ad-badge"><Icon name="star" size={12} /> الأكفأ</span>}
            </div>
            <div className="ad-ad-body">
              <h4 className="ad-ad-name" title={ad.name}>{ad.name}</h4>
              <p className="ad-ad-camp" title={ad.campaign}>{ad.campaign}</p>
              <dl className="ad-ad-stats">
                <div><dt>الإنفاق</dt><dd>{fmtCur(ad.metrics.spend, currency, true)}</dd></div>
                <div><dt>{RESULT_LABELS[ad.resultKind].many}</dt><dd>{ad.resultKind === 'reach' ? fmtShort(ad.metrics.reach) : fmtInt(ad.metrics.results)}</dd></div>
                <div><dt>التكلفة</dt><dd>{fmtCur(ad.metrics.costPerResult, currency)}</dd></div>
                <div><dt>النقر</dt><dd>{fmtPct(ad.metrics.ctr)}</dd></div>
              </dl>
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}

/* ── Age × gender heat grid (single-hue, value printed in each cell) ── */

function ages(rows: AudienceRow[]) {
  const order = ['13-17', '18-24', '25-34', '35-44', '45-54', '55-64', '65+']
  const map = new Map<string, { age: string; female: number; male: number }>()
  for (const r of rows) {
    if (r.gender === 'unknown') continue
    const g = map.get(r.age) ?? { age: r.age, female: 0, male: 0 }
    g[r.gender] += r.results
    map.set(r.age, g)
  }
  return [...map.values()].sort((a, b) => order.indexOf(a.age) - order.indexOf(b.age))
}

function AudienceGrid({ rows }: { rows: AudienceRow[] }) {
  const g = ages(rows)
  const max = Math.max(1, ...g.flatMap(x => [x.female, x.male]))
  const total = g.reduce((s, x) => s + x.female + x.male, 0)
  if (total === 0) return <div className="pt-empty" style={{ padding: '2rem 1rem' }}>لا توجد نتائج كافية لتقسيم الجمهور.</div>
  const cell = (v: number, label: string) => (
    <td className="ad-heat" style={{ ['--heat' as string]: `${Math.round((v / max) * 100)}%` }} data-dark={v / max > 0.55} title={`${label}: ${fmtInt(v)} (${fmtInt((v / total) * 100)}٪)`}>
      <span>{fmtInt(v)}</span>
    </td>
  )
  return (
    <table className="ad-heat-table">
      <thead><tr><th>العمر</th><th>نساء</th><th>رجال</th></tr></thead>
      <tbody>{g.map(x => <tr key={x.age}><th dir="ltr">{x.age}</th>{cell(x.female, `نساء ${x.age}`)}{cell(x.male, `رجال ${x.age}`)}</tr>)}</tbody>
    </table>
  )
}
