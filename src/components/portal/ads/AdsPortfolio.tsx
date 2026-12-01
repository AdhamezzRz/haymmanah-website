'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { Icon } from '../Icon'
import { Spinner, useToast } from '../ui'
import { ChartCard, BarList, GuideContext, VIZ } from '../charts'
import { RESULT_LABELS, type PortfolioReport, type PortfolioRow } from '@/portal/ads/types'
import { useAdsData, useRange, RangePicker, Delta, Sparkline, HealthChip, InsightCard, AdsSkeleton, Updated, fmtCur, fmtInt, fmtPct, fmtShort, fmtDec } from './AdsUi'

export function AdsPortfolio({ isAdmin, connected, connectionName }: { isAdmin: boolean; connected: boolean; connectionName: string | null }) {
  const [range, setRange] = useRange()
  const { data, error, loading, reload } = useAdsData<PortfolioReport>(`/api/portal/ads/portfolio?range=${range}`)
  const [q, setQ] = useState('')
  const [guide, setGuide] = useState(false)
  const [seeding, setSeeding] = useState(false)
  const toast = useToast()

  const rows = useMemo(() => {
    const t = q.trim().toLowerCase()
    return (data?.rows ?? []).filter(r => !t || r.account.name.toLowerCase().includes(t) || (r.account.client?.name ?? '').toLowerCase().includes(t))
  }, [data, q])

  const seedDemo = async () => {
    setSeeding(true)
    try {
      const res = await fetch('/api/portal/ads/demo', { method: 'POST' })
      if (!res.ok) throw new Error('تعذّر تحميل البيانات التجريبية')
      toast('أضفنا ٤ حسابات تجريبية — جرّب كل شيء الآن', 'success')
      await reload(true)
    } catch (e) { toast((e as Error).message, 'error') } finally { setSeeding(false) }
  }

  const total = data?.totals[0]
  const hasDemo = (data?.rows ?? []).some(r => r.account.demo)
  const empty = data && data.rows.length === 0

  return (
    <GuideContext.Provider value={guide}>
      <div className="pt-page-head">
        <div>
          <div className="pt-eyebrow">الإعلانات والأداء</div>
          <h1 className="pt-h1">أداء الإعلانات</h1>
          <p className="pt-lead">كل الحسابات الإعلانية لعملائنا في شاشة واحدة: كم صرفنا، ماذا جاب، وأين يلزم التدخل — بأرقام Meta الحيّة.</p>
        </div>
        <div className="ad-head-actions">
          <span className="ad-conn" data-on={connected}>
            <i className="pt-dot" style={{ background: connected ? 'var(--pt-ok)' : 'var(--viz-other)' }} />
            {connected ? `متصل بـ Meta${connectionName ? ` · ${connectionName}` : ''}` : 'Meta غير مربوط'}
          </span>
          {isAdmin && <Link href="/portal/ads/connect" className="pt-btn"><Icon name="meta" /> {connected ? 'إدارة الربط' : 'ربط Meta Business'}</Link>}
          <Link href="/portal/learn/ads" className="pt-btn pt-btn-ghost lr-lesson-btn" title="درس متحرك: اقرأ أداء الإعلانات في دقيقة"><Icon name="play" size={13} /> <span className="pt-hide-sm">درس قصير</span></Link>
          <Link href="/portal/adaccounts" className="pt-btn pt-btn-ghost"><Icon name="settings" /> الحسابات</Link>
        </div>
      </div>

      <div className="ad-toolbar">
        <RangePicker value={range} onChange={setRange} />
        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
          <label className="pt-guide-toggle"><span className="pt-switch"><input type="checkbox" checked={guide} onChange={e => setGuide(e.target.checked)} /></span> اشرح لي الأرقام</label>
          <Updated at={data?.fetchedAt} loading={loading} onRefresh={() => reload(true)} />
        </div>
      </div>

      {error && <div className="pt-banner" role="alert"><Icon name="alert" /> {error}</div>}

      {!data && loading ? <AdsSkeleton /> : empty ? (
        <Onboarding isAdmin={isAdmin} connected={connected} onDemo={seedDemo} seeding={seeding} />
      ) : data ? (
        <div className="ad-stack" data-loading={loading}>
          {hasDemo && (
            <div className="pt-banner" style={{ background: 'rgba(57,135,229,0.07)', borderColor: 'rgba(57,135,229,0.35)' }}>
              <Icon name="sparkles" style={{ color: 'var(--viz-1)', flexShrink: 0 }} />
              <div style={{ flex: 1 }}>تعرض الصفحة حسابات <strong>تجريبية</strong> بأرقام وهمية لتتعرف على النظام. {isAdmin && !connected && <>عندما تكون جاهزاً <Link href="/portal/ads/connect" style={{ color: 'var(--pt-accent-ink)', textDecoration: 'underline' }}>اربط Meta</Link> وأضف حسابات عملائك الحقيقية.</>}</div>
              <button type="button" className="pt-btn pt-btn-sm" onClick={async () => { await fetch('/api/portal/ads/demo', { method: 'DELETE' }); reload(true) }}>إزالة التجريبي</button>
            </div>
          )}

          {total && (
            <div className="pt-grid pt-grid-4">
              <Kpi label="إجمالي الإنفاق" icon="money" value={fmtCur(total.spend, total.currency, true)} delta={<Delta cur={total.spend} prev={total.prevSpend} size="md" neutral />} sub={`${fmtInt(total.accounts)} حساب · ${data.range.label}`} explain="مجموع ما صُرف على كل الحسابات في الفترة المختارة، والسهم يقارنه بالفترة التي قبلها بنفس الطول." />
              <Kpi label="مرات الظهور" icon="eye" value={fmtShort(total.impressions)} sub={`تكلفة الألف ظهور ${fmtCur(total.impressions ? (total.spend / total.impressions) * 1000 : null, total.currency)}`} explain="كم مرة ظهرت إعلاناتنا على الشاشات. تكلفة الألف ظهور (CPM) = كم ندفع لكل ١٠٠٠ ظهور." />
              <Kpi label="نقرات على الروابط" icon="external" value={fmtShort(total.clicks)} sub={`نسبة النقر ${fmtPct(total.impressions ? (total.clicks / total.impressions) * 100 : null)}`} explain="عدد من ضغط على الإعلان وذهب للموقع أو واتساب. نسبة النقر = النقرات ÷ الظهور. المعتاد ١–٢٪." />
              <Kpi label={total.purchaseValue > 0 ? 'مبيعات من الإعلانات' : 'تكلفة النقرة'} icon={total.purchaseValue > 0 ? 'chart' : 'target'}
                value={total.purchaseValue > 0 ? fmtCur(total.purchaseValue, total.currency, true) : fmtCur(total.clicks ? total.spend / total.clicks : null, total.currency)}
                sub={total.purchaseValue > 0 ? `كل ريال في حسابات المتاجر رجع ${fmtDec(total.purchaseValue / Math.max(1, total.purchaseSpend), 1)} ريال` : 'متوسط كل الحسابات'}
                explain={total.purchaseValue > 0 ? 'قيمة المشتريات التي تتبعها Meta إلى الإعلانات (للمتاجر المربوطة بالبكسل).' : 'كم ندفع في المتوسط مقابل كل نقرة على رابط.'} />
            </div>
          )}

          {data.alerts.length > 0 && (
            <section>
              <h2 className="ad-h2"><Icon name="bell" size={18} /> يحتاج انتباهك ({fmtInt(data.alerts.length)})</h2>
              <div className="ad-insights-grid">
                {data.alerts.slice(0, 6).map(a => (
                  <InsightCard key={`${a.accountId}:${a.id}`} insight={{ ...a, title: `${a.accountName}: ${a.title}` }} action={<Link className="ad-link" href={`/portal/ads/${a.accountId}`}>افتح الحساب ←</Link>} />
                ))}
              </div>
            </section>
          )}

          <section>
            <div className="ad-section-head">
              <h2 className="ad-h2"><Icon name="clients" size={18} /> الحسابات ({fmtInt(rows.length)})</h2>
              <input className="pt-input" style={{ maxWidth: 260 }} placeholder="ابحث باسم العميل أو الحساب…" value={q} onChange={e => setQ(e.target.value)} />
            </div>
            <div className="ad-cards">
              {rows.map(r => <AccountCard key={r.account.id} row={r} />)}
            </div>
          </section>

          {rows.filter(r => !r.error).length > 1 && (
            <div className="pt-grid pt-grid-half">
              <ChartCard title="أين تذهب الميزانية؟" icon="money"
                explain={{ what: 'إنفاق كل حساب في الفترة المختارة، من الأكبر للأصغر.', example: 'إذا حساب واحد يأخذ ٦٠٪ من الإنفاق ونتائجه ضعيفة، فهو أول مكان نراجعه.' }}
                table={{ head: ['الحساب', 'الإنفاق'], rows: rows.filter(r => !r.error).map(r => [r.account.name, fmtCur(r.current.spend, r.account.currency)]) }}>
                <BarList rows={rows.filter(r => !r.error).sort((a, b) => b.current.spend - a.current.spend).map(r => ({ key: r.account.id, label: r.account.client?.name ?? r.account.name, value: r.current.spend, href: `/portal/ads/${r.account.id}` }))} format={v => fmtCur(v, total?.currency, true)} color={VIZ[0]} />
              </ChartCard>
              <ChartCard title="جاذبية الإعلانات — نسبة النقر" icon="target"
                explain={{ what: 'من كل ١٠٠ شخص شاف الإعلان، كم واحد ضغط عليه. أعلى = تصاميم ونصوص أقوى.', example: 'حساب بنسبة ٠٫٦٪ مقابل ٢٪ لغيره ← تصاميمه تحتاج تجديداً.' }}
                table={{ head: ['الحساب', 'نسبة النقر'], rows: rows.filter(r => !r.error).map(r => [r.account.name, fmtPct(r.current.ctr)]) }}>
                <BarList rows={rows.filter(r => !r.error && r.current.ctr !== null).sort((a, b) => (b.current.ctr ?? 0) - (a.current.ctr ?? 0)).map(r => ({ key: r.account.id, label: r.account.client?.name ?? r.account.name, value: Math.round((r.current.ctr ?? 0) * 100) / 100, href: `/portal/ads/${r.account.id}` }))} format={v => fmtPct(v)} color={VIZ[2]} />
              </ChartCard>
            </div>
          )}
        </div>
      ) : null}
    </GuideContext.Provider>
  )
}

function Kpi({ label, icon, value, delta, sub, explain }: { label: string; icon: string; value: string; delta?: React.ReactNode; sub?: string; explain?: string }) {
  return (
    <div className="pt-card pt-stat pt-tile">
      <span className="pt-stat-label"><Icon name={icon} size={15} /> {label}</span>
      <span className="ad-kpi-row"><span className="pt-tile-value">{value}</span>{delta}</span>
      {sub && <span className="pt-stat-sub">{sub}</span>}
      <GuideContext.Consumer>{g => g && explain ? <span className="pt-tile-explain">{explain}</span> : null}</GuideContext.Consumer>
    </div>
  )
}

function AccountCard({ row }: { row: PortfolioRow }) {
  const a = row.account
  const L = RESULT_LABELS[row.resultKind]
  const c = row.current, p = row.previous
  return (
    <Link href={`/portal/ads/${a.id}`} className="pt-card ad-card" data-tone={row.health}>
      <header className="ad-card-head">
        <span className="ad-client-mark" style={{ background: a.client?.color ?? 'var(--viz-other)' }} aria-hidden="true">{(a.client?.name ?? a.name).trim().charAt(0)}</span>
        <span style={{ minWidth: 0, flex: 1 }}>
          <span className="ad-card-title">{a.client?.name ?? a.name}</span>
          <span className="ad-card-sub">{a.client ? a.name : 'غير مربوط بعميل'}{a.demo ? ' · تجريبي' : ''}</span>
        </span>
        <HealthChip tone={row.health} />
      </header>
      {row.error ? (
        <p className="ad-card-error"><Icon name="alert" size={15} /> {row.error}</p>
      ) : (
        <>
          <Sparkline values={row.dailySpend} label={`الإنفاق اليومي لـ ${a.name}`} />
          <dl className="ad-card-metrics">
            <div><dt>الإنفاق</dt><dd>{fmtCur(c.spend, a.currency, true)}</dd><Delta cur={c.spend} prev={p.spend} neutral /></div>
            <div><dt>{L.many}</dt><dd>{fmtShort(c.results)}</dd><Delta cur={c.results} prev={p.results} /></div>
            <div><dt>{L.cost}</dt><dd>{fmtCur(c.costPerResult, a.currency)}</dd><Delta cur={c.costPerResult} prev={p.costPerResult} invert /></div>
            <div><dt>نسبة النقر</dt><dd>{fmtPct(c.ctr)}</dd><Delta cur={c.ctr} prev={p.ctr} /></div>
          </dl>
          {row.headline && <p className="ad-card-headline" data-tone={row.headline.tone}><Icon name={row.headline.tone === 'good' ? 'check' : 'alert'} size={14} /> {row.headline.title}</p>}
        </>
      )}
    </Link>
  )
}

function Onboarding({ isAdmin, connected, onDemo, seeding }: { isAdmin: boolean; connected: boolean; onDemo: () => void; seeding: boolean }) {
  return (
    <section className="pt-card ad-onboard">
      <div className="ad-onboard-art" aria-hidden="true">
        <Icon name="meta" size={40} />
      </div>
      <h2 className="ad-onboard-title">{connected ? 'Meta مربوط — بقي اختيار الحسابات' : 'اربط حساب الأعمال في Meta وشوف كل عملائك في مكان واحد'}</h2>
      <p className="ad-onboard-lead">بعد الربط يظهر هنا لكل عميل: الإنفاق، النتائج، تكلفة النتيجة، أفضل الحملات والإعلانات، وتنبيهات تلقائية بالعربي عند أي مشكلة — بدون ما تفتح مدير الإعلانات.</p>
      <ol className="ad-onboard-steps">
        <li><strong>أنشئ مفتاح وصول</strong><span>من إعدادات الأعمال ← مستخدمو النظام (٥ دقائق، مرة واحدة)</span></li>
        <li><strong>ألصقه هنا</strong><span>نتحقق منه ونعرض كل الحسابات الإعلانية المتاحة</span></li>
        <li><strong>اربط كل حساب بعميله</strong><span>وتبدأ الأرقام بالظهور فوراً</span></li>
      </ol>
      <div className="ad-onboard-cta">
        {isAdmin ? <Link href="/portal/ads/connect" className="pt-btn pt-btn-primary"><Icon name="meta" /> {connected ? 'اختر الحسابات' : 'ابدأ الربط'}</Link>
          : <span className="pt-muted">اطلب من مدير النظام ربط Meta.</span>}
        <button type="button" className="pt-btn" onClick={onDemo} disabled={seeding}>{seeding ? <Spinner /> : <Icon name="sparkles" />} جرّب ببيانات تجريبية</button>
      </div>
    </section>
  )
}
