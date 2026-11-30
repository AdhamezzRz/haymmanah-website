import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { getCurrentUser } from '@/portal/auth'
import { accountReport } from '@/portal/ads/service'
import { isRangeKey } from '@/portal/ads/range'
import { narrative, cur } from '@/portal/ads/insights'
import { RESULT_LABELS, delta, type AccountReport, type DailyPoint } from '@/portal/ads/types'
import { getSettings } from '@/portal/settings'
import { Icon } from '@/components/portal/Icon'
import { PrintButton } from '@/components/portal/PrintButton'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'تقرير أداء الإعلانات' }

const nf = (d = 0) => new Intl.NumberFormat('ar-SA-u-nu-latn', { maximumFractionDigits: d })
const fd = (iso: string) => new Intl.DateTimeFormat('ar-SA-u-nu-latn-ca-gregory', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${iso}T00:00:00Z`))

function Change({ c, p, invert, neutral }: { c: number | null; p: number | null; invert?: boolean; neutral?: boolean }) {
  const d = delta(c, p)
  if (d === null) return <span className="rp-chg">—</span>
  if (Math.abs(d) < 1) return <span className="rp-chg">ثابت</span>
  const good = invert ? d < 0 : d > 0
  return <span className="rp-chg" data-good={neutral ? undefined : good}>{d > 0 ? '▲' : '▼'} {nf().format(Math.abs(d))}٪</span>
}

/** Pure-SVG daily spend columns (prints crisply, no JS). */
function SpendBars({ days, currency }: { days: DailyPoint[]; currency: string }) {
  const max = Math.max(1, ...days.map(d => d.spend))
  const n = days.length
  const w = 100 / n
  return (
    <svg viewBox="0 0 100 32" preserveAspectRatio="none" className="rp-bars" role="img" aria-label={`الإنفاق اليومي، أعلى يوم ${cur(max, currency)}`}>
      {days.map((d, i) => {
        const h = (d.spend / max) * 30
        // RTL: first day on the right
        return <rect key={d.date} x={100 - (i + 1) * w + w * 0.15} y={31 - h} width={w * 0.7} height={Math.max(h, 0.3)} rx={Math.min(0.8, w * 0.2)} fill="#4C63C7" />
      })}
      <line x1="0" x2="100" y1="31.2" y2="31.2" stroke="#CDD4E3" strokeWidth="0.3" />
    </svg>
  )
}

export default async function AdsReportPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ range?: string }> }) {
  const user = await getCurrentUser()
  if (!user) redirect('/portal/login')
  if (user.role === 'member') redirect('/portal')
  const { id } = await params
  const { range } = await searchParams
  let r: AccountReport | null
  try {
    r = await accountReport(id, isRangeKey(range) ? range : 'last_month')
  } catch (e) {
    return <div className="pt-banner" role="alert"><Icon name="alert" /> {(e as Error).message}</div>
  }
  if (!r) notFound()
  const settings = await getSettings()
  const a = r.account, c = r.current, p = r.previous
  const L = RESULT_LABELS[r.resultKind]
  const money = (v: number | null) => (v === null ? '—' : cur(v, a.currency))
  const clientNotes = r.insights.filter(i => i.id !== 'status' && i.id !== 'cap' && i.id !== 'pace')

  const kpis: [string, string, React.ReactNode][] = [
    ['الإنفاق', money(c.spend), <Change key="s" c={c.spend} p={p.spend} neutral />],
    [L.many, r.resultKind === 'reach' ? nf().format(c.reach) : nf().format(c.results), <Change key="r" c={c.results} p={p.results} />],
    [L.cost, money(c.costPerResult), <Change key="cpr" c={c.costPerResult} p={p.costPerResult} invert />],
    c.purchases > 0 ? ['العائد على الإنفاق', c.roas !== null ? `${nf(2).format(c.roas)}×` : '—', <Change key="roas" c={c.roas} p={p.roas} />] : ['الأشخاص الذين وصلناهم', nf().format(c.reach), <Change key="reach" c={c.reach} p={p.reach} />],
    ['مرات الظهور', nf().format(c.impressions), <Change key="imp" c={c.impressions} p={p.impressions} />],
    ['نقرات على الرابط', nf().format(c.clicks), <Change key="clk" c={c.clicks} p={p.clicks} />],
    ['نسبة النقر', c.ctr !== null ? `${nf(2).format(c.ctr)}٪` : '—', <Change key="ctr" c={c.ctr} p={p.ctr} />],
    ['تكلفة الألف ظهور', money(c.cpm), <Change key="cpm" c={c.cpm} p={p.cpm} invert />],
  ]

  return (
    <div>
      <div className="pt-no-print" style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', marginBottom: '1.25rem', flexWrap: 'wrap' }}>
        <Link href={`/portal/ads/${id}`} className="pt-btn pt-btn-ghost"><Icon name="chevronRight" /> رجوع للحساب</Link>
        <PrintButton />
        <span className="pt-dim" style={{ fontSize: '0.86rem' }}>
          الفترة: {['7d', '14d', '30d', 'this_month', 'last_month'].map(k => (
            <Link key={k} href={`?range=${k}`} style={{ marginInline: '0.3rem', fontWeight: r!.range.key === k ? 800 : 400, color: r!.range.key === k ? 'var(--pt-accent-ink)' : undefined }}>{({ '7d': '٧ أيام', '14d': '١٤ يوم', '30d': '٣٠ يوم', this_month: 'هذا الشهر', last_month: 'الشهر الماضي' } as Record<string, string>)[k]}</Link>
          ))}
        </span>
      </div>

      <article className="rp" dir="rtl">
        <style>{`
          .rp { background: #fff; color: #141A3A; width: min(210mm, 100%); margin: 0 auto; padding: 16mm 15mm; border-radius: 8px; box-shadow: 0 20px 60px rgba(20,26,58,0.16); font-family: var(--font-role-heading); font-size: 12.5px; line-height: 1.65; }
          .rp * { box-sizing: border-box; }
          .rp-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 2rem; padding-bottom: 1.1rem; border-bottom: 2px solid #141A3A; margin-bottom: 1.4rem; }
          .rp-brand { font-family: var(--font-role-display); font-size: 1.9rem; line-height: 1; color: #2E3373; }
          .rp-brand-sub { font-size: 10.5px; color: #5B678F; margin-top: 0.4rem; }
          .rp-title { text-align: end; }
          .rp-title h1 { margin: 0; font-size: 1.3rem; font-weight: 800; }
          .rp-title p { margin: 0.2rem 0 0; color: #4A5578; }
          .rp-summary { background: #F4F6FB; border-radius: 10px; padding: 0.9rem 1.1rem; margin-bottom: 1.3rem; font-size: 13.5px; line-height: 1.9; }
          .rp-summary strong { display: block; font-size: 11px; color: #4C63C7; margin-bottom: 0.2rem; }
          .rp-kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 0.6rem; margin-bottom: 1.3rem; }
          .rp-kpi { border: 1px solid #E4E8F1; border-radius: 10px; padding: 0.65rem 0.8rem; }
          .rp-kpi span { display: block; font-size: 10.5px; color: #4A5578; font-weight: 700; }
          .rp-kpi b { display: block; font-size: 1.15rem; font-weight: 800; margin: 0.15rem 0; font-variant-numeric: tabular-nums; }
          .rp-chg { font-size: 10.5px; color: #636D8E; font-variant-numeric: tabular-nums; }
          .rp-chg[data-good='true'] { color: #1C7A50; }
          .rp-chg[data-good='false'] { color: #B23A34; }
          .rp h2 { font-size: 13px; font-weight: 800; margin: 1.3rem 0 0.6rem; }
          .rp-bars { width: 100%; height: 90px; display: block; }
          .rp-axis { display: flex; justify-content: space-between; font-size: 10px; color: #636D8E; margin-top: 0.2rem; }
          .rp table { width: 100%; border-collapse: collapse; }
          .rp th { text-align: start; font-size: 10.5px; color: #4A5578; padding: 0.45rem 0.5rem; border-bottom: 1.5px solid #141A3A; }
          .rp td { padding: 0.5rem; border-bottom: 1px solid #E4E8F1; vertical-align: top; }
          .rp td.n, .rp th.n { text-align: end; font-variant-numeric: tabular-nums; white-space: nowrap; }
          .rp-notes { display: grid; grid-template-columns: 1fr 1fr; gap: 0.6rem; }
          .rp-note { border: 1px solid #E4E8F1; border-radius: 10px; padding: 0.6rem 0.8rem; break-inside: avoid; }
          .rp-note b { display: block; font-size: 12px; margin-bottom: 0.15rem; }
          .rp-note[data-tone='good'] b { color: #1C7A50; }
          .rp-note[data-tone='warn'] b, .rp-note[data-tone='bad'] b { color: #9A6100; }
          .rp-note p { margin: 0; font-size: 11px; color: #4A5578; }
          .rp-foot { margin-top: 1.6rem; padding-top: 0.8rem; border-top: 1px solid #E4E8F1; display: flex; justify-content: space-between; font-size: 10px; color: #636D8E; }
          @media (max-width: 700px) { .rp { padding: 1.25rem; } .rp-kpis { grid-template-columns: 1fr 1fr; } .rp-notes { grid-template-columns: 1fr; } }
          @media print {
            @page { size: A4; margin: 10mm; }
            html, body { background: #fff !important; }
            .portal { display: block !important; background: #fff !important; min-height: 0 !important; }
            .pt-side, .pt-top, .pt-banner, .pt-toasts { display: none !important; }
            .pt-main { padding: 0 !important; }
            .rp { box-shadow: none; border-radius: 0; width: 100%; padding: 2mm; }
            .rp-kpis { grid-template-columns: repeat(4, 1fr); }
            .rp section { break-inside: avoid; }
          }
        `}</style>

        <header className="rp-head">
          <div>
            <div className="rp-brand">{String(settings.companyName || 'هيمنة')}</div>
            <div className="rp-brand-sub">تقرير أداء الإعلانات · Meta</div>
          </div>
          <div className="rp-title">
            <h1>{a.client?.name ?? a.name}</h1>
            <p>{fd(r.range.since)} — {fd(r.range.until)}</p>
            <p style={{ fontSize: '10.5px' }}>مقارنة بـ {fd(r.range.prevSince)} — {fd(r.range.prevUntil)}</p>
          </div>
        </header>

        <section className="rp-summary"><strong>الخلاصة</strong>{narrative(a, r.resultKind, c, p, r.range)}</section>

        <section className="rp-kpis">
          {kpis.map(([label, value, chg]) => <div key={label} className="rp-kpi"><span>{label}</span><b>{value}</b>{chg}</div>)}
        </section>

        {r.daily.some(d => d.spend > 0) && (
          <section>
            <h2>الإنفاق اليومي</h2>
            <SpendBars days={r.daily} currency={a.currency} />
            <div className="rp-axis"><span>{fd(r.range.since)}</span><span>{fd(r.range.until)}</span></div>
          </section>
        )}

        {r.campaigns.length > 0 && (
          <section>
            <h2>الحملات</h2>
            <table>
              <thead><tr><th>الحملة</th><th>الهدف</th><th className="n">الإنفاق</th><th className="n">النتائج</th><th className="n">تكلفة النتيجة</th><th className="n">نسبة النقر</th></tr></thead>
              <tbody>
                {r.campaigns.slice(0, 12).map(x => (
                  <tr key={x.id}>
                    <td>{x.name}</td><td>{x.objectiveLabel}</td>
                    <td className="n">{money(x.metrics.spend)}</td>
                    <td className="n">{x.resultKind === 'reach' ? `${nf().format(x.metrics.reach)} وصول` : `${nf().format(x.metrics.results)} ${RESULT_LABELS[x.resultKind].many}`}</td>
                    <td className="n">{money(x.metrics.costPerResult)}{x.resultKind === 'reach' ? ' / ألف' : ''}</td>
                    <td className="n">{x.metrics.ctr !== null ? `${nf(2).format(x.metrics.ctr)}٪` : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}

        {r.platforms.length > 0 && (
          <section>
            <h2>المنصات</h2>
            <table>
              <thead><tr><th>المنصة</th><th className="n">الإنفاق</th><th className="n">الحصة</th><th className="n">{L.many}</th></tr></thead>
              <tbody>{r.platforms.filter(s => s.spend > 0).map(s => <tr key={s.key}><td>{s.label}</td><td className="n">{money(s.spend)}</td><td className="n">{nf().format((s.spend / Math.max(1, c.spend)) * 100)}٪</td><td className="n">{nf().format(s.results)}</td></tr>)}</tbody>
            </table>
          </section>
        )}

        {clientNotes.length > 0 && (
          <section>
            <h2>ملاحظات وتوصيات</h2>
            <div className="rp-notes">{clientNotes.slice(0, 6).map(i => <div key={i.id} className="rp-note" data-tone={i.tone}><b>{i.title}</b><p>{i.body}</p></div>)}</div>
          </section>
        )}

        <footer className="rp-foot">
          <span>المصدر: Meta Ads · الأرقام حسب نسب Meta الافتراضية (نقرة ٧ أيام / مشاهدة يوم)</span>
          <span>{String(settings.companyName || 'هيمنة')} · {new Intl.DateTimeFormat('ar-SA-u-nu-latn', { dateStyle: 'medium', timeZone: 'Asia/Riyadh' }).format(new Date())}</span>
        </footer>
      </article>
    </div>
  )
}
