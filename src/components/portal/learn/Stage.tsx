'use client'

/**
 * The lesson "film set": a faithful miniature of the portal drawn at a fixed
 * 1280×720, scaled to fit. Every element the script can point at carries a
 * data-k key; the player measures those to steer the cursor and spotlight.
 */
import { forwardRef } from 'react'
import { Icon } from '../Icon'
import type { Lesson, LearnScreen, SceneValue } from '@/portal/learn/lessons'

export const STAGE_W = 1280
export const STAGE_H = 720

type V = Record<string, SceneValue>
const s = (v: SceneValue | undefined) => (v === undefined || v === null || v === false ? '' : String(v))
const sar = (n: number) => `${Math.round(n).toLocaleString('ar-EG')} ر.س`

/* ── shell ─────────────────────────────────────────────────────────── */

const NAV: { group: string; items: [string, string, string][] }[] = [
  { group: '', items: [['dashboard', 'dashboard', 'لوحة التحكم']] },
  { group: 'المبيعات', items: [['clients', 'clients', 'العملاء'], ['deals', 'deals', 'فرص البيع'], ['interactions', 'interactions', 'سجل التواصل']] },
  { group: 'الإعلانات', items: [['ads', 'megaphone', 'أداء الإعلانات']] },
  { group: 'العمل', items: [['projects', 'projects', 'المشاريع'], ['tasks', 'tasks', 'المهام'], ['content', 'content', 'تقويم المحتوى']] },
  { group: 'المالية', items: [['invoices', 'invoices', 'الفواتير']] },
  { group: 'النظام', items: [['team', 'team', 'الفريق'], ['learn', 'learn', 'مركز التعلّم']] },
]

function Frame({ active, title, v, typing, children }: { active: string; title: string; v: V; typing: string | null; children: React.ReactNode }) {
  return (
    <div className="lr-app">
      <aside className="lr-side" data-k="nav">
        <div className="lr-brand"><span className="lr-brand-mark">هـ</span><b>هيمنة</b></div>
        {NAV.map(g => (
          <div key={g.group || 'top'}>
            {g.group && <div className="lr-nav-label">{g.group}</div>}
            {g.items.map(([key, icon, label]) => (
              <div key={key} className="lr-nav-item" data-k={`nav-${key}`} data-on={active === key}><Icon name={icon} size={15} /> {label}</div>
            ))}
          </div>
        ))}
        <div className="lr-me"><span className="lr-av" style={{ background: '#B0589E' }}>س</span><div><b>سارة القحطاني</b><small>مديرة الحسابات</small></div></div>
      </aside>
      <header className="lr-top">
        <b className="lr-top-title">{title}</b>
        <span className="lr-grow" />
        <span className="lr-search" data-k="search"><Icon name="search" size={14} /> ابحث أو نفّذ أمراً… <kbd>⌘K</kbd></span>
        <span className="lr-ibtn" data-k="theme"><Icon name={v.dark ? 'sun' : 'moon'} size={16} /></span>
        <span className="lr-ibtn" data-k="bell"><Icon name="bell" size={16} /><i className="lr-badge">٣</i></span>
      </header>
      <main className="lr-main">{children}</main>

      {v.bellOpen && (
        <div className="lr-pop lr-bell-pop">
          <b>يحتاج تصرّفك</b>
          {[
            ['#C4504A', 'مهمة متأخرة: تصاميم حملة اليوم الوطني', 'منذ يومين'],
            ['#D98E04', 'متابعة: معرض المسار — اتصال اليوم', 'اليوم ٤:٠٠ م'],
            ['#4C63C7', 'فاتورة INV-0142 لم تُسدَّد بعد', 'استحقت أمس'],
          ].map(([c, t, d]) => <div key={t} className="lr-pop-row"><i className="lr-dot" style={{ background: c }} /><span>{t}<small>{d}</small></span></div>)}
        </div>
      )}
      {v.palette && (
        <div className="lr-scrim">
          <div className="lr-palette">
            <div className="lr-palette-in" data-k="q"><Icon name="search" size={18} /> <span>{s(v.q) || <em>اكتب للبحث…</em>}{typing === 'q' && <i className="lr-caret" />}</span></div>
            {s(v.q).length > 2 ? (
              <>
                <div className="lr-palette-row on"><Icon name="clients" size={15} /> مطعم الديوان <small>عميل · نشط</small></div>
                <div className="lr-palette-row"><Icon name="projects" size={15} /> حملة رمضان — مطعم الديوان <small>مشروع</small></div>
                <div className="lr-palette-row"><Icon name="invoices" size={15} /> INV-0138 · مطعم الديوان <small>فاتورة · مدفوعة</small></div>
              </>
            ) : (
              <>
                <div className="lr-palette-row"><Icon name="plus" size={15} /> عميل جديد</div>
                <div className="lr-palette-row"><Icon name="plus" size={15} /> مهمة جديدة</div>
                <div className="lr-palette-row"><Icon name="plus" size={15} /> فاتورة جديدة</div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

const Head = ({ eyebrow, title, children }: { eyebrow?: string; title: string; children?: React.ReactNode }) => (
  <div className="lr-head">
    <div>{eyebrow && <div className="lr-eyebrow">{eyebrow}</div>}<h1>{title}</h1></div>
    <div className="lr-head-act">{children}</div>
  </div>
)

const Field = ({ k, label, value, placeholder, caret, select, half }: { k: string; label: string; value: string; placeholder?: string; caret?: boolean; select?: boolean; half?: boolean }) => (
  <label className="lr-field" data-half={half}>
    <span>{label}</span>
    <span className="lr-input" data-k={k} data-filled={!!value}>
      {value || <em>{placeholder ?? (select ? 'اختر…' : '')}</em>}
      {caret && <i className="lr-caret" />}
      {select && <Icon name="chevronDown" size={14} className="lr-sel" />}
    </span>
  </label>
)

const Chip = ({ color, children }: { color: string; children: React.ReactNode }) => (
  <span className="lr-chip" style={{ color: `color-mix(in srgb, ${color} 70%, var(--pt-text))`, background: `color-mix(in srgb, ${color} 13%, transparent)`, borderColor: `color-mix(in srgb, ${color} 32%, transparent)` }}>{children}</span>
)

const Av = ({ n, c }: { n: string; c: string }) => <span className="lr-av" style={{ background: c }}>{n}</span>

function Spark({ pts, color }: { pts: number[]; color: string }) {
  const max = Math.max(...pts), min = Math.min(...pts)
  const d = pts.map((p, i) => `${(i / (pts.length - 1)) * 100},${28 - ((p - min) / (max - min || 1)) * 24}`).join(' ')
  return <svg viewBox="0 0 100 30" className="lr-spark" preserveAspectRatio="none"><polyline points={d} fill="none" stroke={color} strokeWidth="2" vectorEffect="non-scaling-stroke" /></svg>
}

/* ── screens ───────────────────────────────────────────────────────── */

function Dashboard({ v }: { v: V }) {
  const kpis = [
    ['الإيراد هذا الشهر', '٤٨٬٥٠٠ ر.س', '+١٢٪', 'كل الفواتير المدفوعة من أول الشهر.', 'مثال: دفع الديوان ١٢ ألف أمس.'],
    ['مهام مفتوحة', '١٨', '٣ متأخرة', 'مهام لم تكتمل بعد، والمتأخر منها بالأحمر.', 'مثال: ريل الافتتاح يستحق الخميس.'],
    ['عملاء نشطون', '١٢', '+٢', 'عملاء عندهم اشتراك شغّال الآن.', 'مثال: كوفي حرف صار نشط هالأسبوع.'],
    ['فرص مفتوحة', '٨٤٬٠٠٠ ر.س', '٧ فرص', 'قيمة الفرص اللي ما انقفلت بعد.', 'مثال: باقة ريلز ٦ آلاف في التفاوض.'],
  ]
  const bars = [32, 41, 38, 52, 47, 61]
  return (
    <>
      <Head eyebrow="الإثنين ١ ديسمبر" title="صباح الخير، سارة 👋">
        <span className="lr-btn" data-k="explain" data-on={!!v.explain}><Icon name="guide" size={15} /> وضع الشرح {v.explain ? 'مفعّل' : 'متوقف'}</span>
      </Head>
      <div className="lr-kpis" data-k="kpis">
        {kpis.map(([l, n, d, what, ex]) => (
          <div key={l} className="lr-card lr-kpi">
            <small>{l}</small><b>{n}</b><span className="lr-kpi-d">{d}</span>
            {v.explain && <div className="lr-explain"><p><b>وش يعني؟</b> {what}</p><p>{ex}</p></div>}
          </div>
        ))}
      </div>
      <div className="lr-split">
        <div className="lr-card lr-pad">
          <div className="lr-card-t">الإيراد آخر ٦ أشهر</div>
          <div className="lr-bars">{bars.map((b, i) => <div key={i} style={{ height: `${b * 1.6}%` }} data-last={i === bars.length - 1} />)}</div>
          <div className="lr-bars-x">{['يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'].map(m => <span key={m}>{m}</span>)}</div>
        </div>
        <div className="lr-card lr-pad">
          <div className="lr-card-t">مهامي اليوم</div>
          {[['مونتاج ريل الافتتاح', 'كوفي حرف', '#4C63C7'], ['تصاميم حملة اليوم الوطني', 'معرض المسار', '#C4504A'], ['تقرير نوفمبر', 'مطعم الديوان', '#2E9E6B']].map(([t, c, col]) => (
            <div key={t} className="lr-li"><i className="lr-dot" style={{ background: col }} /><span>{t}<small>{c}</small></span></div>
          ))}
        </div>
      </div>
    </>
  )
}

const CLIENTS: [string, string, string, string, string][] = [
  ['مطعم الديوان', 'نشط', '#2E9E6B', 'سارة', '١٢٬٠٠٠'],
  ['معرض المسار', 'نشط', '#2E9E6B', 'فهد', '٩٬٥٠٠'],
  ['متجر عطور ليالي', 'عرض سعر', '#D98E04', 'سارة', '—'],
  ['شقق الروابي', 'متوقف مؤقتاً', '#B07A2A', 'نورة', '٧٬٠٠٠'],
]

function Clients({ v, typing }: { v: V; typing: string | null }) {
  return (
    <>
      <Head eyebrow="١٢ نشط · ٤ محتملون" title="العملاء"><span className="lr-btn lr-primary" data-k="new"><Icon name="plus" size={15} /> عميل جديد</span></Head>
      <div className="lr-table">
        <div className="lr-tr lr-th"><span>اسم العميل</span><span>الحالة</span><span>مدير الحساب</span><span>الاشتراك الشهري</span></div>
        {v.saved && (
          <div className="lr-tr lr-new" data-k="row-new"><b>كوفي حرف</b><span><Chip color="#6B7A99">عميل محتمل</Chip></span><span><Av n="س" c="#B0589E" /> سارة</span><span>—</span></div>
        )}
        {CLIENTS.map(([n, st, c, o, r]) => (
          <div key={n} className="lr-tr"><b>{n}</b><span><Chip color={c}>{st}</Chip></span><span><Av n={o[0]!} c="#4C63C7" /> {o}</span><span>{r === '—' ? r : `${r} ر.س`}</span></div>
        ))}
      </div>
      {v.form && (
        <div className="lr-scrim">
          <div className="lr-modal">
            <div className="lr-modal-h"><b>عميل جديد</b><Icon name="close" size={16} /></div>
            <div className="lr-form">
              <Field k="f-name" label="اسم العميل *" value={s(v.name)} placeholder="مثال: مطعم الديوان" caret={typing === 'name'} />
              <Field k="f-status" label="الحالة *" value={s(v.status)} select half />
              <Field k="f-source" label="كيف وصل إلينا؟" value={s(v.source)} select half />
              <Field k="f-phone" label="الجوال" value={s(v.phone)} placeholder="05xxxxxxxx" caret={typing === 'phone'} half />
              <Field k="f-city" label="المدينة" value="الرياض" half />
            </div>
            <div className="lr-modal-f"><span className="lr-btn">إلغاء</span><span className="lr-btn lr-primary" data-k="save">حفظ</span></div>
          </div>
        </div>
      )}
    </>
  )
}

const STAGES: [string, string, string, number][] = [
  ['new', 'فرصة جديدة', '#6B7A99', 10], ['contacted', 'تم التواصل', '#4C63C7', 20], ['meeting', 'اجتماع', '#1F8FB8', 40],
  ['proposal', 'عرض سعر', '#B0589E', 60], ['negotiation', 'تفاوض', '#D98E04', 80], ['won', 'مكسوبة', '#2E9E6B', 100],
]
const OTHER_DEALS: [string, string, number, string][] = [
  ['هوية بصرية كاملة', 'شقق الروابي', 18000, 'new'], ['حملة اليوم الوطني', 'معرض المسار', 22000, 'proposal'],
  ['تصوير منتجات', 'متجر عطور ليالي', 9000, 'negotiation'], ['إعلانات سناب', 'مطعم الديوان', 14000, 'meeting'], ['موقع إلكتروني', 'عيادة بسمة', 15000, 'new'],
]

export function DealCard({ ghost }: { ghost?: boolean }) {
  return (
    <div className="lr-kcard lr-kcard-hero" data-ghost={ghost}>
      <b>باقة ريلز شهرية</b><small>كوفي حرف</small>
      <div className="lr-kcard-f"><span>{sar(6000)}</span><Av n="س" c="#B0589E" /></div>
    </div>
  )
}

function Deals({ v, dragging }: { v: V; dragging: boolean }) {
  const stage = s(v.dealStage) || 'contacted'
  const prob = Object.fromEntries(STAGES.map(x => [x[0], x[3]]))
  const forecast = OTHER_DEALS.reduce((a, d) => a + d[2] * (prob[d[3]]! / 100), 0) + 6000 * (prob[stage]! / 100)
  return (
    <>
      <Head eyebrow="٦ فرص مفتوحة" title="فرص البيع">
        <div className="lr-forecast" data-k="forecast"><small>الإيراد المتوقّع</small><b key={stage} className="lr-pop-in">{sar(forecast)}</b></div>
        <span className="lr-btn lr-primary"><Icon name="plus" size={15} /> فرصة جديدة</span>
      </Head>
      <div className="lr-kanban lr-k6">
        {STAGES.map(([k, label, color]) => (
          <div key={k} className="lr-kcol" data-k={`col-${k}`}>
            <div className="lr-kcol-h"><i className="lr-dot" style={{ background: color }} />{label}</div>
            {stage === k && <div data-k="card-deal" style={{ opacity: dragging ? 0.35 : 1 }}><DealCard /></div>}
            {OTHER_DEALS.filter(d => d[3] === k).map(d => (
              <div key={d[0]} className="lr-kcard"><b>{d[0]}</b><small>{d[1]}</small><div className="lr-kcard-f"><span>{sar(d[2])}</span></div></div>
            ))}
          </div>
        ))}
      </div>
      {v.celebrate && <Confetti />}
    </>
  )
}

function Confetti() {
  const colors = ['#2E9E6B', '#D98E04', '#4C63C7', '#B0589E', '#1F8FB8']
  return (
    <div className="lr-confetti" aria-hidden>
      {Array.from({ length: 36 }, (_, i) => (
        <i key={i} style={{ insetInlineStart: `${(i * 37) % 100}%`, background: colors[i % colors.length], animationDelay: `${(i % 9) * 70}ms`, transform: `rotate(${i * 23}deg)` }} />
      ))}
    </div>
  )
}

const TCOLS: [string, string, string][] = [['todo', 'قيد الانتظار', '#6B7A99'], ['doing', 'جارٍ العمل', '#4C63C7'], ['review', 'للمراجعة', '#D98E04'], ['done', 'مكتملة', '#2E9E6B']]
const OTHER_TASKS: [string, string, string, string, string][] = [
  ['تصاميم حملة اليوم الوطني', 'معرض المسار', 'ف', '#1F8FB8', 'todo'], ['كتابة محتوى ديسمبر', 'مطعم الديوان', 'ن', '#2E9E6B', 'todo'],
  ['تقرير نوفمبر', 'مطعم الديوان', 'س', '#B0589E', 'doing'], ['جلسة تصوير المنتجات', 'متجر عطور ليالي', 'ع', '#D98E04', 'review'], ['شعار شقق الروابي', 'شقق الروابي', 'ف', '#1F8FB8', 'done'],
]

export function TaskCard({ v, ghost }: { v?: V; ghost?: boolean }) {
  return (
    <div className="lr-kcard lr-kcard-hero" data-ghost={ghost}>
      <span className="lr-tag">عالية</span>
      <b>مونتاج ريل الافتتاح</b><small>كوفي حرف</small>
      <div className="lr-kcard-f"><span><Icon name="calendar" size={12} /> الخميس</span>{v?.rated ? <span className="lr-stars-s">★★★★★</span> : <Av n="ر" c="#C47A4A" />}</div>
    </div>
  )
}

function Tasks({ v, typing, dragging }: { v: V; typing: string | null; dragging: boolean }) {
  const col = s(v.taskCol) || 'todo'
  const stars = Number(v.stars ?? 0)
  return (
    <>
      <Head eyebrow="١٨ مهمة مفتوحة · ٣ متأخرة" title="المهام"><span className="lr-btn lr-primary"><Icon name="plus" size={15} /> مهمة جديدة</span></Head>
      <div className="lr-kanban lr-k4">
        {TCOLS.map(([k, label, color]) => (
          <div key={k} className="lr-kcol" data-k={`col-${k}`}>
            <div className="lr-kcol-h"><i className="lr-dot" style={{ background: color }} />{label}</div>
            {col === k && <div data-k="card-task" style={{ opacity: dragging ? 0.35 : 1 }}><TaskCard v={v} /></div>}
            {OTHER_TASKS.filter(t => t[4] === k).map(t => (
              <div key={t[0]} className="lr-kcard"><b>{t[0]}</b><small>{t[1]}</small><div className="lr-kcard-f"><span /><Av n={t[2]} c={t[3]} /></div></div>
            ))}
          </div>
        ))}
      </div>
      {v.rate && (
        <div className="lr-scrim lr-scrim-side">
          <div className="lr-drawer">
            <div className="lr-modal-h"><b>مونتاج ريل الافتتاح</b><Chip color="#2E9E6B">مكتملة</Chip></div>
            <div className="lr-drawer-b">
              <div className="lr-kv"><span>المكلّف</span><b><Av n="ر" c="#C47A4A" /> ريم</b></div>
              <div className="lr-kv"><span>اكتملت</span><b>الأربعاء — قبل الموعد بيوم</b></div>
              <div className="lr-field"><span>تقييم الإنجاز</span>
                <div className="lr-stars">{[1, 2, 3, 4, 5].map(n => <i key={n} data-k={`star-${n}`} data-on={n <= stars}>★</i>)}</div>
              </div>
              <div className="lr-field"><span>ملاحظة التقييم</span>
                <span className="lr-input lr-textarea" data-k="f-note">{s(v.note) || <em>ما الذي كان ممتازاً؟</em>}{typing === 'note' && <i className="lr-caret" />}</span>
              </div>
            </div>
            <div className="lr-modal-f"><span className="lr-btn lr-primary" data-k="save">حفظ التقييم</span></div>
          </div>
        </div>
      )}
    </>
  )
}

function QR({ seed }: { seed: number }) {
  const n = 21
  const cells: React.ReactNode[] = []
  let x = seed
  const finder = (r: number, c: number): boolean | null => {
    for (const [r0, c0] of [[0, 0], [0, n - 7], [n - 7, 0]] as const) {
      const R = r - r0, C = c - c0
      if (R >= 0 && R < 7 && C >= 0 && C < 7) return R === 0 || R === 6 || C === 0 || C === 6 || (R >= 2 && R <= 4 && C >= 2 && C <= 4)
    }
    return null
  }
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    let on = finder(r, c)
    if (on === null) { x = (x * 1103515245 + 12345) & 0x7fffffff; on = (x >> 7) % 2 === 0 }
    if (on) cells.push(<rect key={`${r}-${c}`} x={c} y={r} width="1" height="1" />)
  }
  return <svg viewBox={`-1 -1 ${n + 2} ${n + 2}`} className="lr-qr"><rect x="-1" y="-1" width={n + 2} height={n + 2} fill="#fff" />{<g fill="#141A3A">{cells}</g>}</svg>
}

function Invoice({ v, typing }: { v: V; typing: string | null }) {
  const price = Number(s(v.price) || 0)
  const vat = price * 0.15
  const status = s(v.invStatus) || 'draft'
  const ST: Record<string, [string, string]> = { draft: ['مسودة', '#6B7A99'], sent: ['مرسلة', '#4C63C7'], paid: ['مدفوعة', '#2E9E6B'] }
  const [stLabel, stColor] = ST[status]!
  return (
    <>
      <Head eyebrow="فاتورة ضريبية" title="INV-0143"><span className="lr-btn" data-k="print"><Icon name="print" size={15} /> طباعة / PDF</span><span className="lr-btn lr-primary">حفظ</span></Head>
      <div className="lr-inv">
        <div className="lr-card lr-pad lr-form">
          <Field k="f-client" label="العميل *" value={s(v.client)} select half />
          <label className="lr-field" data-half>
            <span>الحالة</span>
            <span className="lr-input" data-k="f-status"><Chip color={stColor}>{stLabel}</Chip><Icon name="chevronDown" size={14} className="lr-sel" /></span>
          </label>
          <div className="lr-items">
            <div className="lr-items-h"><span>البند</span><span>الكمية</span><span>السعر</span></div>
            <div className="lr-items-r">
              <span className="lr-input" data-k="f-item">{s(v.item) || <em>وصف الخدمة</em>}{typing === 'item' && <i className="lr-caret" />}</span>
              <span className="lr-input">١</span>
              <span className="lr-input" data-k="f-price">{price ? price.toLocaleString('ar-EG') : <em>٠</em>}{typing === 'price' && <i className="lr-caret" />}</span>
            </div>
            <div className="lr-add"><Icon name="plus" size={13} /> بند جديد</div>
          </div>
        </div>
        <div className="lr-paper">
          <div className="lr-paper-h"><span className="lr-brand-mark">هـ</span><div><b>فاتورة ضريبية</b><small>هيمنة للتسويق الرقمي · الرقم الضريبي ٣١٠٤٥٦٧٨٩٠٠٠٠٣</small></div></div>
          <div className="lr-paper-to"><small>إلى</small><b>{s(v.client) || '—'}</b></div>
          <div className="lr-paper-line"><span>{s(v.item) || '—'}</span><b>{price ? sar(price) : '—'}</b></div>
          <div className="lr-paper-foot">
            {price > 0 ? <div data-k="qr"><QR seed={price} /></div> : <div className="lr-qr lr-qr-empty" data-k="qr" />}
            <div className="lr-totals" data-k="totals">
              <div><span>المجموع</span><b>{sar(price)}</b></div>
              <div><span>ضريبة القيمة المضافة ١٥٪</span><b>{sar(vat)}</b></div>
              <div className="lr-total"><span>الإجمالي</span><b>{sar(price + vat)}</b></div>
            </div>
          </div>
          {status === 'paid' && <div className="lr-stamp">مدفوعة</div>}
        </div>
      </div>
    </>
  )
}

const ACCS: [string, string, string, string, string, number[], string, 'good' | 'warn' | 'bad'][] = [
  ['مطعم الديوان', '٨٬٤٢٠ ر.س', '٦١٢ محادثة', '١٣٫٧ ر.س', '−٩٪', [4, 6, 5, 7, 8, 7, 9, 10], 'الأداء ممتاز', 'good'],
  ['معرض المسار', '١١٬٢٠٠ ر.س', '١٤٨ عميل محتمل', '٧٥٫٧ ر.س', '+٢٤٪', [6, 7, 6, 8, 7, 9, 8, 9], 'التكلفة ارتفعت', 'warn'],
  ['شقق الروابي', '٢٬٩٥٠ ر.س', '٣١ عميل محتمل', '٩٥٫٢ ر.س', '—', [8, 7, 7, 6, 5, 2, 0, 0], 'توقف الصرف', 'bad'],
]
const TONE = { good: '#2E9E6B', warn: '#D98E04', bad: '#C4504A' }

function Ads({ v }: { v: V }) {
  return (
    <>
      <Head eyebrow="٤ حسابات مربوطة · Meta" title="أداء الإعلانات">
        <span className="lr-btn" data-k="range"><Icon name="calendar" size={15} /> {s(v.range) || 'آخر ٧ أيام'} <Icon name="chevronDown" size={13} /></span>
      </Head>
      <div className="lr-strip" data-k="totals">
        {[['إجمالي الصرف', '٢٢٬٥٧٠ ر.س', '+٨٪'], ['النتائج', '٧٩١', '+١٤٪'], ['مرات الظهور', '١٫٢ مليون', '+٥٪'], ['متوسط النقر', '١٫٤٪', '+٠٫٢']].map(([l, n, d]) => (
          <div key={l}><small>{l}</small><b>{n}</b><span className="lr-up">▲ {d}</span></div>
        ))}
      </div>
      <div className="lr-card lr-pad lr-alerts" data-k="alerts">
        <div className="lr-card-t"><Icon name="alert" size={15} /> يحتاج انتباهك</div>
        <div className="lr-li"><i className="lr-dot" style={{ background: TONE.bad }} /><span><b>شقق الروابي</b> — الحساب ما صرف شي آخر يومين<small>غالباً الحملات موقوفة أو فيه مشكلة دفع</small></span></div>
        <div className="lr-li"><i className="lr-dot" style={{ background: TONE.warn }} /><span><b>معرض المسار</b> — تكلفة العميل المحتمل ارتفعت ٢٤٪<small>جرّب تجدد الإعلانات أو توسّع الجمهور</small></span></div>
      </div>
      <div className="lr-accs">
        {ACCS.map(([n, spend, res, cpr, d, pts, h, tone], i) => (
          <div key={n} className="lr-card lr-acc" data-k={`acc-${i + 1}`}>
            <div className="lr-acc-h"><b>{n}</b><Chip color={TONE[tone]}>{h}</Chip></div>
            <Spark pts={pts} color={TONE[tone]} />
            <div className="lr-acc-g">
              <div><small>الصرف</small><b>{spend}</b></div>
              <div><small>النتائج</small><b>{res}</b></div>
              <div><small>تكلفة النتيجة</small><b>{cpr} <span className={d.startsWith('−') ? 'lr-up' : d === '—' ? '' : 'lr-down'}>{d}</span></b></div>
            </div>
          </div>
        ))}
      </div>
    </>
  )
}

function AdsAccount({ v }: { v: V }) {
  return (
    <>
      <Head eyebrow="مطعم الديوان · Meta" title="أداء الحساب">
        <span className="lr-btn" data-k="range"><Icon name="calendar" size={15} /> {s(v.range) || 'آخر ٣٠ يوم'} <Icon name="chevronDown" size={13} /></span>
        <span className="lr-btn lr-primary" data-k="report"><Icon name="print" size={15} /> تقرير العميل</span>
      </Head>
      <div className="lr-card lr-pad lr-summary" data-k="summary">
        <div className="lr-card-t"><Icon name="sparkles" size={15} /> الخلاصة</div>
        <p>صرفنا <b>٨٬٤٢٠ ر.س</b> وجبنا <b>٦١٢ محادثة واتساب</b> بتكلفة <b>١٣٫٧ ر.س</b> للمحادثة — أرخص بـ ٩٪ من الفترة اللي قبلها. أفضل حملة «عروض الغداء»، والإعلان الأكفأ هو فيديو المشويات.</p>
      </div>
      <div className="lr-kpis lr-kpis-sm">
        {[['الصرف', '٨٬٤٢٠', '+٦٪', ''], ['المحادثات', '٦١٢', '+١٧٪', 'up'], ['تكلفة المحادثة', '١٣٫٧ ر.س', '−٩٪', 'up'], ['نسبة النقر', '١٫٩٪', '+٠٫٣', 'up']].map(([l, n, d, c]) => (
          <div key={l} className="lr-card lr-kpi"><small>{l}</small><b>{n}</b><span className={c ? 'lr-up' : 'lr-flat'}>{d}</span></div>
        ))}
      </div>
      <div className="lr-split lr-split-ads">
        <div className="lr-table lr-table-sm">
          <div className="lr-tr lr-th"><span>الحملة</span><span>الصرف</span><span>تكلفة المحادثة</span><span>مقارنة</span></div>
          <div className="lr-tr" data-k="camp-1"><b>عروض الغداء</b><span>٣٬٩٠٠</span><span>٩٫٨</span><span><Chip color="#2E9E6B">أرخص ٢٨٪</Chip></span></div>
          <div className="lr-tr"><b>توصيل الويكند</b><span>٢٬٨٢٠</span><span>١٤٫١</span><span><Chip color="#6B7A99">قريب المتوسط</Chip></span></div>
          <div className="lr-tr"><b>الافتتاح الجديد</b><span>١٬٧٠٠</span><span>٢٢٫٤</span><span><Chip color="#C4504A">أغلى ٦٣٪</Chip></span></div>
        </div>
        <div className="lr-ads">
          {[['فيديو المشويات', 'linear-gradient(135deg,#C47A4A,#7A3B1E)', true], ['صورة البوفيه', 'linear-gradient(135deg,#D98E04,#8A4B00)', false]].map(([n, bg, best]) => (
            <div key={String(n)} className="lr-ad" data-k={best ? 'topad' : undefined}>
              <div className="lr-ad-img" style={{ background: String(bg) }}>{best && <span className="lr-best">الأكفأ</span>}<Icon name="play" size={22} /></div>
              <b>{n}</b><small>{best ? '٩٫١ ر.س للمحادثة' : '١٥٫٢ ر.س للمحادثة'}</small>
            </div>
          ))}
        </div>
      </div>
    </>
  )
}

function Connect({ v, typing }: { v: V; typing: string | null }) {
  const steps = ['أنشئ تطبيقاً من نوع Business في Meta for Developers', 'أنشئ «مستخدم نظام» من إعدادات البزنس', 'أعطه الحسابات الإعلانية بصلاحية «عرض الأداء»', 'أنشئ مفتاحاً لا ينتهي: ads_read + business_management', 'الصق المفتاح هنا واضغط تحقّق']
  return (
    <>
      <Head eyebrow="خطوة واحدة · مرة واحدة" title="ربط Meta Business" />
      <div className="lr-connect">
        <div className="lr-card lr-pad" data-k="steps">
          <div className="lr-card-t">الخطوات</div>
          {steps.map((t, i) => <div key={t} className="lr-step" data-k={`step-${i + 1}`}><i>{(i + 1).toLocaleString('ar-EG')}</i><span>{t}</span></div>)}
        </div>
        <div className="lr-stack">
          <div className="lr-card lr-pad">
            <div className="lr-card-t"><Icon name="key" size={15} /> ١ · مفتاح الوصول</div>
            <span className="lr-input lr-textarea lr-mono" data-k="token" dir="ltr">{s(v.token) || <em>EAAG…</em>}{typing === 'token' && <i className="lr-caret" />}</span>
            <div className="lr-row-end">{v.verified ? <Chip color="#2E9E6B"><Icon name="check" size={13} /> تم التحقق · ٣ حسابات</Chip> : <span />}<span className="lr-btn lr-primary" data-k="verify"><Icon name="shield" size={15} /> تحقّق واحفظ</span></div>
          </div>
          {v.verified && (
            <div className="lr-card lr-pad lr-pop-in">
              <div className="lr-card-t"><Icon name="link" size={15} /> ٢ · اربط كل حساب بعميله</div>
              <div data-k="acc-pick">
                {[['Diwan Restaurant — Ads', 'مطعم الديوان'], ['Al Masar Showroom', 'معرض المسار'], ['Rawabi Apartments KSA', 'شقق الروابي']].map(([a, c]) => (
                  <div key={a} className="lr-pick"><span className="lr-check" data-on="true"><Icon name="check" size={12} /></span><span dir="ltr" className="lr-mono">{a}</span><span className="lr-input lr-input-sm">{c}<small className="lr-sugg">مقترح</small></span></div>
                ))}
              </div>
              <div className="lr-row-end"><span /><span className="lr-btn lr-primary" data-k="link-save">ربط ٣ حسابات</span></div>
            </div>
          )}
          <div className="lr-safe" data-k="safe"><Icon name="shield" size={18} /><span><b>قراءة فقط.</b> النظام لا يعدّل ولا يوقف أي إعلان، والمفتاح محفوظ مشفّراً على خادمنا.</span></div>
        </div>
      </div>
    </>
  )
}

function Report({ v }: { v: V }) {
  return (
    <div className="lr-report">
      <div className="lr-report-bar"><b>تقرير مطعم الديوان · نوفمبر</b><span className="lr-grow" /><span className="lr-btn lr-primary" data-k="pdf"><Icon name="print" size={15} /> طباعة / حفظ PDF</span>{v.saved && <span className="lr-btn lr-wa lr-pop-in"><Icon name="whatsapp" size={15} /> أرسل واتساب</span>}</div>
      <div className="lr-a4" data-k="report-page">
        <div className="lr-a4-h"><span className="lr-brand-mark">هـ</span><div><b>تقرير الأداء الشهري</b><small>مطعم الديوان · ١–٣٠ نوفمبر</small></div></div>
        <div className="lr-a4-kpis">
          {[['الصرف', '٨٬٤٢٠ ر.س', '+٦٪'], ['المحادثات', '٦١٢', '+١٧٪'], ['تكلفة المحادثة', '١٣٫٧ ر.س', '−٩٪'], ['الوصول', '١٨٤ ألف', '+١١٪']].map(([l, n, d]) => <div key={l}><small>{l}</small><b>{n}</b><span>{d} عن أكتوبر</span></div>)}
        </div>
        <div className="lr-a4-chart">{[22, 30, 26, 34, 40, 37, 44, 48, 41, 52, 55, 50, 58, 61].map((h, i) => <i key={i} style={{ height: `${h}%` }} />)}</div>
        <div className="lr-a4-lines">{['عروض الغداء — أرخص حملة بـ ٩٫٨ ر.س', 'توصيل الويكند — مستقرة', 'الافتتاح الجديد — نقترح تجديد الإعلان'].map(t => <span key={t}>{t}</span>)}</div>
      </div>
    </div>
  )
}

function Team({ v, typing }: { v: V; typing: string | null }) {
  return (
    <>
      <Head eyebrow="٦ أعضاء" title="الفريق"><span className="lr-btn lr-primary" data-k="new"><Icon name="userPlus" size={15} /> عضو جديد</span></Head>
      <div className="lr-table">
        <div className="lr-tr lr-th"><span>الاسم</span><span>الصلاحية</span><span>المسمّى</span><span>الحالة</span></div>
        {v.invite && <div className="lr-tr lr-new"><b><Av n="ر" c="#C47A4A" /> ريم العتيبي</b><span><Chip color="#6B7A99">عضو</Chip></span><span>مصممة</span><span><Chip color="#D98E04">بانتظار التفعيل</Chip></span></div>}
        {[['سارة القحطاني', 'مدير', '#4C63C7', 'مديرة الحسابات'], ['فهد الدوسري', 'مشرف', '#1F8FB8', 'مدير المبيعات'], ['نورة الشهري', 'عضو', '#6B7A99', 'كاتبة محتوى']].map(([n, r, c, t]) => (
          <div key={n} className="lr-tr"><b><Av n={n[0]!} c={c} /> {n}</b><span><Chip color={c}>{r}</Chip></span><span>{t}</span><span><Chip color="#2E9E6B">فعّال</Chip></span></div>
        ))}
      </div>
      {v.invite && (
        <div className="lr-card lr-pad lr-invite lr-pop-in">
          <div className="lr-card-t"><Icon name="link" size={15} /> رابط الدعوة لريم</div>
          <div className="lr-invite-row"><span className="lr-input lr-mono" dir="ltr">himna.sa/portal/invite/k7Q2…xR</span><span className="lr-btn" data-k="copy"><Icon name="copy" size={15} /> نسخ</span><span className="lr-btn lr-wa" data-k="wa"><Icon name="whatsapp" size={15} /> واتساب</span></div>
          <small data-k="invite-note"><Icon name="clock" size={13} /> يُستخدم مرة واحدة · ينتهي خلال ٣ أيام</small>
        </div>
      )}
      {v.form && (
        <div className="lr-scrim">
          <div className="lr-modal">
            <div className="lr-modal-h"><b>عضو جديد</b><Icon name="close" size={16} /></div>
            <div className="lr-form">
              <Field k="f-name" label="الاسم *" value={s(v.name)} caret={typing === 'name'} />
              <Field k="f-email" label="البريد الإلكتروني *" value={s(v.email)} caret={typing === 'email'} half />
              <Field k="f-role" label="الصلاحية *" value={s(v.role)} select half />
              <Field k="f-pass" label="كلمة المرور" value="" placeholder="اتركها فارغة لإرسال دعوة" half />
            </div>
            <div className="lr-modal-f"><span className="lr-btn">إلغاء</span><span className="lr-btn lr-primary" data-k="save">حفظ</span></div>
          </div>
        </div>
      )}
    </>
  )
}

function Card({ lesson, outro }: { lesson: Lesson; outro?: boolean }) {
  return (
    <div className="lr-title-card" style={{ ['--lc' as string]: lesson.color }}>
      <div className="lr-title-orb"><Icon name={outro ? 'check' : lesson.icon} size={56} /></div>
      <div className="lr-title-eyebrow">{outro ? 'انتهى الدرس' : 'مركز التعلّم · هيمنة'}</div>
      <h2>{lesson.title}</h2>
      <p>{outro ? 'الحين دورك — جرّبها في النظام.' : lesson.summary}</p>
    </div>
  )
}

const TITLES: Partial<Record<LearnScreen, [string, string]>> = {
  dashboard: ['dashboard', 'لوحة التحكم'], clients: ['clients', 'العملاء'], deals: ['deals', 'فرص البيع'], tasks: ['tasks', 'المهام'],
  invoice: ['invoices', 'الفواتير'], ads: ['ads', 'أداء الإعلانات'], adsAccount: ['ads', 'أداء الإعلانات'], connect: ['ads', 'ربط Meta'],
  report: ['ads', 'تقرير العميل'], team: ['team', 'الفريق'],
}

export function Screen({ lesson, screen, v, typing, dragging }: { lesson: Lesson; screen: LearnScreen; v: V; typing: string | null; dragging: string | null }) {
  if (screen === 'intro' || screen === 'outro') return <Card lesson={lesson} outro={screen === 'outro'} />
  const [active, title] = TITLES[screen] ?? ['dashboard', 'هيمنة']
  const body =
    screen === 'dashboard' ? <Dashboard v={v} />
    : screen === 'clients' ? <Clients v={v} typing={typing} />
    : screen === 'deals' ? <Deals v={v} dragging={dragging === 'card-deal'} />
    : screen === 'tasks' ? <Tasks v={v} typing={typing} dragging={dragging === 'card-task'} />
    : screen === 'invoice' ? <Invoice v={v} typing={typing} />
    : screen === 'ads' ? <Ads v={v} />
    : screen === 'adsAccount' ? <AdsAccount v={v} />
    : screen === 'connect' ? <Connect v={v} typing={typing} />
    : screen === 'report' ? <Report v={v} />
    : <Team v={v} typing={typing} />
  return <Frame active={active} title={title} v={v} typing={typing}>{body}</Frame>
}

/** Fixed-size canvas; children are overlays (cursor, spotlight, captions). */
export const StageCanvas = forwardRef<HTMLDivElement, { scale: number; dark?: boolean; children: React.ReactNode }>(
  function StageCanvas({ scale, dark, children }, ref) {
    return (
      <div className="lr-stage-fit" style={{ width: STAGE_W * scale, height: STAGE_H * scale }}>
        <div ref={ref} className="lr-stage" data-dark={dark} dir="rtl" style={{ width: STAGE_W, height: STAGE_H, transform: `scale(${scale})` }}>
          {children}
        </div>
      </div>
    )
  },
)
