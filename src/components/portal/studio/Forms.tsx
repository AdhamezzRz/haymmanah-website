'use client'

/** The two document editors' form columns: case study and article. */
import { useMemo, useRef, useState } from 'react'
import { Icon } from '../Icon'
import { sectors, disciplines, disciplineColors } from '@/lib/work'
import { articleStats } from '@/lib/article'
import { SLUG_RE, slugify, insightDateToIso, isoToInsightDate, fmtDuration, type WorkData, type InsightData } from '@/portal/studio/shared'
import { Section, Field, AutoText, ListEditor, TagInput, Chips } from './Fields'
import { MediaPicker, MediaDrawer } from './MediaLibrary'
import { useMedia, thumb, focalCss, type LibItem } from './client'

type Set<T> = (patch: Partial<T>) => void

function SlugField({ value, onChange, base, from, liveSlug }: { value: string; onChange: (v: string) => void; base: string; from: string; liveSlug?: string }) {
  const bad = value && !SLUG_RE.test(value)
  return (
    <Field label="رابط الصفحة" field="slug" error={bad ? 'حروف إنجليزية صغيرة وأرقام وشرطات فقط' : null}
      hint={liveSlug && liveSlug !== value ? <>عند النشر يتحوّل الرابط القديم <span dir="ltr">/{liveSlug}</span> تلقائياً إلى الجديد.</> : 'قصير ومفهوم — يظهر في قوقل وعند المشاركة.'}>
      <div className="st-slug">
        <span className="st-slug-base" dir="ltr">himna.sa{base}/</span>
        <input className="pt-input" dir="ltr" value={value} onChange={e => onChange(e.target.value.toLowerCase().replace(/\s+/g, '-'))} aria-invalid={bad ? 'true' : undefined} />
        <button type="button" className="pt-btn pt-btn-ghost pt-btn-sm" onClick={() => onChange(slugify(from))} title="اقتراح من العنوان"><Icon name="wand" size={15} /> اقتراح</button>
      </div>
    </Field>
  )
}

/* ── Case study ───────────────────────────────────────────────────── */

function Gallery({ srcs, onChange, bySrc }: { srcs: string[]; onChange: (v: string[]) => void; bySrc: Map<string, LibItem> }) {
  const [picking, setPicking] = useState(false)
  const [detail, setDetail] = useState<string | null>(null)
  const drag = useRef<number | null>(null)
  const [over, setOver] = useState<number | null>(null)
  const drop = (to: number) => {
    const from = drag.current
    drag.current = null; setOver(null)
    if (from === null || from === to) return
    const next = [...srcs]
    const [x] = next.splice(from, 1)
    next.splice(to, 0, x)
    onChange(next)
  }
  const current = detail ? bySrc.get(detail) : undefined
  return (
    <>
      <div className="st-gallery">
        {srcs.map((src, i) => {
          const m = bySrc.get(src)
          return (
            <div key={src} className="st-gthumb" draggable data-over={over === i ? 'true' : undefined}
              onDragStart={e => { drag.current = i; e.dataTransfer.effectAllowed = 'move' }}
              onDragOver={e => { e.preventDefault(); setOver(i) }}
              onDragLeave={() => setOver(o => (o === i ? null : o))}
              onDrop={e => { e.preventDefault(); drop(i) }}
              style={{ background: m?.color ?? 'var(--pt-sunken)' }}>
              <img src={thumb(src, 256)} alt={m?.alt ?? ''} style={{ objectPosition: focalCss(m) }} draggable={false} />
              {i === 0 && <span className="st-gthumb-cover">الغلاف</span>}
              {m && m.kind === 'image' && !m.alt && <span className="st-gthumb-warn" title="بلا وصف">!</span>}
              <span className="st-gthumb-tools">
                <button type="button" onClick={() => setDetail(src)} aria-label="الوصف ونقطة التركيز" title="الوصف ونقطة التركيز"><Icon name="focus" size={14} /></button>
                {i > 0 && <button type="button" onClick={() => onChange([src, ...srcs.filter(s => s !== src)])} aria-label="اجعلها الغلاف" title="اجعلها الغلاف"><Icon name="star" size={14} /></button>}
                <button type="button" onClick={() => onChange(srcs.filter(s => s !== src))} aria-label="إزالة من المعرض" title="إزالة"><Icon name="close" size={14} /></button>
              </span>
              <span className="st-gthumb-grip" aria-hidden="true"><Icon name="grip" size={14} /></span>
            </div>
          )
        })}
        <button type="button" className="st-gadd" onClick={() => setPicking(true)}><Icon name="plus" size={22} /><span>إضافة صور</span></button>
      </div>
      <p className="pt-help" style={{ marginTop: '0.5rem' }}>اسحب لإعادة الترتيب — الأولى هي الغلاف في بطاقة المشروع وصفحة الأعمال.</p>
      {picking && <MediaPicker kind="image" multiple title="اختر صور المعرض" initial={srcs}
        disabled={m => (srcs.includes(m.src) ? 'موجودة في المعرض' : null)}
        onClose={() => setPicking(false)} onPick={items => { onChange([...srcs, ...items.map(m => m.src).filter(s => !srcs.includes(s))]); setPicking(false) }} />}
      {current && <MediaDrawer m={current} onClose={() => setDetail(null)} canDelete={false} />}
    </>
  )
}

type Video = { video: string; poster: string }

export function VideoSlot({ label, hint, value, onChange, muted, bySrc }: { label: string; hint: string; value?: Video; onChange: (v?: Video) => void; muted: boolean; bySrc: Map<string, LibItem> }) {
  const [picking, setPicking] = useState(false)
  const m = value ? bySrc.get(value.video) : undefined
  const conflict = muted && m?.people
  return (
    <div className="st-vslot" data-conflict={conflict ? 'true' : undefined}>
      <div className="st-vslot-media" style={{ background: m?.color ?? 'var(--pt-sunken)' }}>
        {value ? <img src={thumb(value.poster || m?.poster, 384)} alt="" /> : <Icon name="film" size={26} />}
        {m?.duration ? <span className="st-badge">{fmtDuration(m.duration)}</span> : null}
      </div>
      <div className="st-vslot-body">
        <strong>{label}</strong>
        <span className="pt-help">{conflict ? 'يظهر فيه أشخاص — لا يُستخدم كفيديو صامت تلقائي. انقله إلى «فيديو بالصوت».' : hint}</span>
        <div style={{ display: 'flex', gap: '0.4rem', marginTop: '0.4rem' }}>
          <button type="button" className="pt-btn pt-btn-sm" onClick={() => setPicking(true)}><Icon name={value ? 'refresh' : 'plus'} size={14} /> {value ? 'تغيير' : 'اختيار فيديو'}</button>
          {value && <button type="button" className="pt-btn pt-btn-ghost pt-btn-sm" onClick={() => onChange(undefined)}>إزالة</button>}
        </div>
      </div>
      {picking && <MediaPicker kind="video" title={label}
        disabled={x => (muted && x.people ? 'فيه أشخاص' : !x.poster ? 'بلا صورة غلاف' : null)}
        onClose={() => setPicking(false)} onPick={([x]) => { onChange({ video: x.src, poster: x.poster ?? '' }); setPicking(false) }} />}
    </div>
  )
}

function MoreVideos({ items, onChange, bySrc }: { items: NonNullable<WorkData['moreVideos']>; onChange: (v: WorkData['moreVideos']) => void; bySrc: Map<string, LibItem> }) {
  const [picking, setPicking] = useState(false)
  const set = (i: number, p: Partial<(typeof items)[number]>) => onChange(items.map((v, j) => (j === i ? { ...v, ...p } : v)))
  return (
    <div className="st-more">
      {items.map((v, i) => {
        const m = bySrc.get(v.video)
        const forced = !!m?.people
        return (
          <div key={v.video + i} className="st-more-row">
            <div className="st-more-thumb" style={{ background: m?.color }}><img src={thumb(v.poster, 256)} alt="" /></div>
            <input className="pt-input" value={v.label ?? ''} placeholder="عنوان قصير (اختياري) — مثال: من تغطية المدونين" onChange={e => set(i, { label: e.target.value || undefined })} />
            <label className="pt-switch" title={forced ? 'فيه أشخاص — الصوت إلزامي' : undefined}>
              <input type="checkbox" checked={forced || !!v.withSound} disabled={forced} onChange={e => set(i, { withSound: e.target.checked || undefined })} />
              بالصوت
            </label>
            <button type="button" className="pt-btn pt-btn-ghost pt-btn-icon pt-btn-sm" onClick={() => onChange(items.filter((_, j) => j !== i))} aria-label="إزالة"><Icon name="close" size={15} /></button>
          </div>
        )
      })}
      <button type="button" className="pt-btn pt-btn-sm st-add" onClick={() => setPicking(true)}><Icon name="plus" size={15} /> فيديو إضافي</button>
      {picking && <MediaPicker kind="video" multiple title="فيديوهات إضافية" disabled={x => (!x.poster ? 'بلا صورة غلاف' : null)}
        onClose={() => setPicking(false)}
        onPick={xs => { onChange([...items, ...xs.map(x => ({ video: x.src, poster: x.poster ?? '', ...(x.people ? { withSound: true } : {}) }))]); setPicking(false) }} />}
    </div>
  )
}

function LogoSlot({ value, onChange, bySrc }: { value?: WorkData['logo']; onChange: (v?: WorkData['logo']) => void; bySrc: Map<string, LibItem> }) {
  const [picking, setPicking] = useState(false)
  return (
    <div className="st-logo">
      <div className="st-logo-box">{value ? <img src={thumb(value.src, 384)} alt="" /> : <Icon name="image" size={22} />}</div>
      <div style={{ display: 'flex', gap: '0.4rem' }}>
        <button type="button" className="pt-btn pt-btn-sm" onClick={() => setPicking(true)}>{value ? 'تغيير الشعار' : 'اختيار الشعار'}</button>
        {value && <button type="button" className="pt-btn pt-btn-ghost pt-btn-sm" onClick={() => onChange(undefined)}>إزالة</button>}
      </div>
      {picking && <MediaPicker kind="image" title="شعار العميل (PNG أو WebP بخلفية شفافة)" onClose={() => setPicking(false)} onPick={([m]) => {
        const h = 110, w = m.w && m.h ? Math.round((m.w / m.h) * h) : 290
        onChange({ src: m.src, width: w, height: h }); setPicking(false)
        void bySrc
      }} />}
    </div>
  )
}

export function WorkForm({ d, set, liveSlug }: { d: WorkData; set: Set<WorkData>; liveSlug?: string }) {
  const { bySrc } = useMedia()
  const cover = d.media?.[0] ? bySrc.get(d.media[0]) : undefined
  return (
    <>
      <Section id="basics" title="الأساسيات" icon="clients" hint="ما يظهر في بطاقة المشروع وصفحة الأعمال.">
        <div className="pt-form-grid">
          <Field label="اسم العميل" field="client">
            <input className="pt-input st-title-input" value={d.client} onChange={e => set({ client: e.target.value })} placeholder="مثال: مطعم روزا" />
          </Field>
          <Field label="العبارة الرئيسية" field="tagline" hint="سطر واحد يلخّص ما صنعناه." count={d.tagline.length} max={90}>
            <input className="pt-input" value={d.tagline} onChange={e => set({ tagline: e.target.value })} placeholder="مثال: هوية فاخرة لتجربة عائلية استثنائية" />
          </Field>
          <SlugField value={d.slug} onChange={slug => set({ slug })} base="/work" from={d.client} liveSlug={liveSlug} />
          <Field label="القطاع" half field="sector">
            <select className="pt-select" value={d.sector} onChange={e => set({ sector: e.target.value as WorkData['sector'] })}>
              {sectors.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          </Field>
          <Field label="السنة" half field="year">
            <input className="pt-input pt-num" type="number" dir="ltr" min={2015} max={2100} value={d.year} onChange={e => set({ year: Number(e.target.value) })} />
          </Field>
          <Field label="لون هوية العميل" field="sectorColor" hint="يلوّن غلاف الصفحة وبطاقتها.">
            <div className="st-color">
              <input className="pt-input" type="color" value={d.sectorColor} onChange={e => set({ sectorColor: e.target.value })} />
              <span dir="ltr" className="pt-dim">{d.sectorColor}</span>
              {cover?.color && cover.color !== d.sectorColor && (
                <button type="button" className="pt-btn pt-btn-ghost pt-btn-sm" onClick={() => set({ sectorColor: cover.color! })}>
                  <span className="st-swatch" style={{ background: cover.color }} /> لون الغلاف
                </button>
              )}
            </div>
          </Field>
          <Field label="التخصصات" field="disciplines" hint="تُستخدم في فلاتر صفحة الأعمال.">
            <Chips options={disciplines} value={d.disciplines} onChange={v => set({ disciplines: v })} colors={disciplineColors} />
          </Field>
        </div>
      </Section>

      <Section id="story" title="القصة" icon="edit" hint="اكتب كما تحكيها لعميل جديد في اجتماع.">
        <Field label="التحدي" field="challenge" hint="ما مشكلة العميل أو هدفه قبل أن يأتي إلينا؟" count={d.challenge.length}>
          <AutoText value={d.challenge} onChange={v => set({ challenge: v })} minRows={3} />
        </Field>
        <Field label="ماذا فعلنا" field="strategy" hint="الاستراتيجية والقرارات الإبداعية — ولماذا." count={d.strategy.length}>
          <AutoText value={d.strategy} onChange={v => set({ strategy: v })} minRows={3} />
        </Field>
        <Field label="ما سلّمناه" field="deliverables">
          <ListEditor items={d.deliverables} onChange={v => set({ deliverables: v })} placeholder="مثال: ١٢ بوستر لإطلاقات السيارات" addLabel="إضافة مُخرج" />
        </Field>
      </Section>

      <Section id="media" title="الصور" icon="image">
        <div id="f-media" data-field="media"><Gallery srcs={d.media ?? []} onChange={v => set({ media: v })} bySrc={bySrc} /></div>
      </Section>

      <Section id="video" title="الفيديو" icon="film" hint="سياستنا: من يظهر وجهه يُعرض بزر تشغيل مع الصوت فقط، والفيديو الصامت التلقائي للقطات بلا أشخاص.">
        <div id="f-video" data-field="video" className="st-vslots">
          <VideoSlot label="فيديو خلفية صامت" hint="يعمل تلقائياً بلا صوت أعلى الصفحة وفي الرئيسية — لقطات بلا أشخاص." value={d.ambientReel} onChange={v => set({ ambientReel: v })} muted bySrc={bySrc} />
          <VideoSlot label="فيديو بالصوت" hint="يشتغل عند الضغط — للمقابلات والمدونين وكل من يظهر وجهه." value={d.spotlightVideo} onChange={v => set({ spotlightVideo: v })} muted={false} bySrc={bySrc} />
        </div>
        <Field label="فيديوهات إضافية">
          <MoreVideos items={d.moreVideos ?? []} onChange={v => set({ moreVideos: v?.length ? v : undefined })} bySrc={bySrc} />
        </Field>
        <Field label="شعار العميل" field="logo" hint="يضيف العميل لشريط «يثقون بنا» في الرئيسية.">
          <LogoSlot value={d.logo} onChange={v => set({ logo: v })} bySrc={bySrc} />
        </Field>
      </Section>

      <Section id="results" title="النتائج والشهادة" icon="trendUp">
        <div className="st-policy"><Icon name="shield" size={18} /><span>لا نكتب رقماً أو شهادة لم يقدّمها العميل فعلاً. اترك القسم فارغاً إن لم تكن لدينا أرقام موثّقة — سيختفي من الصفحة.</span></div>
        <Field label="أرقام النتائج" field="results">
          <div className="st-pairs">
            {(d.results ?? []).map((r, i) => (
              <div key={i} className="st-pair">
                <input className="pt-input" value={r.value} placeholder="٣.٢×" onChange={e => set({ results: (d.results ?? []).map((x, j) => (j === i ? { ...x, value: e.target.value } : x)) })} />
                <input className="pt-input" value={r.label} placeholder="عائد الإنفاق الإعلاني" onChange={e => set({ results: (d.results ?? []).map((x, j) => (j === i ? { ...x, label: e.target.value } : x)) })} />
                <button type="button" className="pt-btn pt-btn-ghost pt-btn-icon pt-btn-sm" onClick={() => set({ results: (d.results ?? []).filter((_, j) => j !== i) })} aria-label="حذف"><Icon name="close" size={15} /></button>
              </div>
            ))}
            <button type="button" className="pt-btn pt-btn-sm st-add" onClick={() => set({ results: [...(d.results ?? []), { label: '', value: '' }] })}><Icon name="plus" size={15} /> رقم موثّق</button>
          </div>
        </Field>
        <Field label="شهادة العميل" field="testimonial">
          <AutoText value={d.testimonial?.quote ?? ''} minRows={2} placeholder="نص الشهادة كما قالها العميل" onChange={quote => set({ testimonial: quote ? { quote, author: d.testimonial?.author ?? '', role: d.testimonial?.role ?? '' } : undefined })} />
          {d.testimonial && (
            <div className="pt-form-grid" style={{ marginTop: '0.6rem' }}>
              <input className="pt-input" value={d.testimonial.author} placeholder="الاسم" onChange={e => set({ testimonial: { ...d.testimonial!, author: e.target.value } })} />
              <input className="pt-input" value={d.testimonial.role} placeholder="المنصب" onChange={e => set({ testimonial: { ...d.testimonial!, role: e.target.value } })} />
            </div>
          )}
        </Field>
      </Section>
    </>
  )
}

/* ── Article ──────────────────────────────────────────────────────── */

function BodyEditor({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const ref = useRef<HTMLTextAreaElement | null>(null)
  const [picking, setPicking] = useState(false)
  const st = useMemo(() => articleStats(value), [value])
  const edit = (fn: (sel: string) => { text: string; select?: [number, number] }, block = false) => {
    const el = ref.current
    if (!el) return
    const s = el.selectionStart, e = el.selectionEnd
    let before = value.slice(0, s), after = value.slice(e)
    const r = fn(value.slice(s, e))
    if (block) {
      if (before && !before.endsWith('\n\n')) before = before.replace(/\n?$/, '\n\n')
      if (after && !after.startsWith('\n\n')) after = after.replace(/^\n?/, '\n\n')
    }
    const next = before + r.text + after
    onChange(next)
    requestAnimationFrame(() => {
      el.focus()
      const [a, b] = r.select ?? [r.text.length, r.text.length]
      el.setSelectionRange(before.length + a, before.length + b)
    })
  }
  const tools: { icon: string; label: string; key?: string; run: () => void }[] = [
    { icon: 'heading', label: 'عنوان فرعي', run: () => edit(t => ({ text: `## ${t || 'عنوان فرعي'}`, select: [3, 3 + (t || 'عنوان فرعي').length] }), true) },
    { icon: 'heading', label: 'عنوان أصغر', run: () => edit(t => ({ text: `### ${t || 'عنوان'}`, select: [4, 4 + (t || 'عنوان').length] }), true) },
    { icon: 'bold', label: 'غامق', key: 'b', run: () => edit(t => ({ text: `**${t || 'نص مهم'}**`, select: [2, 2 + (t || 'نص مهم').length] })) },
    { icon: 'link', label: 'رابط', key: 'k', run: () => edit(t => ({ text: `[${t || 'نص الرابط'}](/services)`, select: [(t || 'نص الرابط').length + 3, (t || 'نص الرابط').length + 12] })) },
    { icon: 'list', label: 'قائمة', run: () => edit(t => ({ text: (t || 'بند').split('\n').map(l => `- ${l.replace(/^[-•]\s*/, '')}`).join('\n') }), true) },
    { icon: 'quote', label: 'اقتباس', run: () => edit(t => ({ text: `> ${t || 'جملة تستحق التوقف عندها'}` }), true) },
    { icon: 'image', label: 'صورة', run: () => setPicking(true) },
  ]
  return (
    <div className="st-body" id="f-body" data-field="body">
      <div className="st-body-tools" role="toolbar" aria-label="تنسيق">
        {tools.map((t, i) => (
          <button key={i} type="button" onMouseDown={e => e.preventDefault()} onClick={t.run} title={t.key ? `${t.label} (⌘${t.key.toUpperCase()})` : t.label} aria-label={t.label} data-small={i === 1 ? 'true' : undefined}>
            <Icon name={t.icon} size={i === 1 ? 13 : 16} />
          </button>
        ))}
        <span className="st-body-stats">{st.words.toLocaleString('ar-SA')} كلمة · {st.readingTime.toLocaleString('ar-SA')} د قراءة · {st.headings.length.toLocaleString('ar-SA')} عناوين</span>
      </div>
      <AutoText
        value={value}
        onChange={onChange}
        minRows={14}
        className="st-body-text"
        placeholder={'ابدأ الكتابة هنا…\n\n## عنوان فرعي\n\nفقرة عادية. **نص غامق** و[رابط لخدمة](/services).\n\n- بند\n- بند'}
        onKeyDown={e => {
          if (!(e.metaKey || e.ctrlKey)) return
          const t = tools.find(x => x.key === e.key.toLowerCase())
          if (t) { e.preventDefault(); t.run() }
        }}
        inputRef={ref}
      />
      {picking && <MediaPicker kind="image" title="إدراج صورة في المقال" onClose={() => setPicking(false)} onPick={([m]) => { setPicking(false); edit(() => ({ text: `![${m.alt ?? ''}](${m.src})` }), true) }} />}
    </div>
  )
}

function Serp({ d }: { d: InsightData }) {
  const cut = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s)
  return (
    <div className="st-serp" aria-label="معاينة نتيجة قوقل">
      <div className="st-serp-site"><span className="st-serp-fav">هـ</span><span><b>هيمنة للتسويق الرقمي</b><small dir="ltr">himna.sa › insights › {d.slug || '…'}</small></span></div>
      <div className="st-serp-title">{cut(d.title || 'عنوان المقال', 62)}</div>
      <div className="st-serp-desc"><span className="pt-dim">{d.date} — </span>{cut(d.excerpt || 'الوصف المختصر يظهر هنا…', 158)}</div>
      {(d.faqs ?? []).filter(f => f.q).slice(0, 2).map((f, i) => <div key={i} className="st-serp-faq">{f.q}<Icon name="chevronDown" size={14} /></div>)}
    </div>
  )
}

export function InsightForm({ d, set, topics, liveSlug }: { d: InsightData; set: Set<InsightData>; topics: string[]; liveSlug?: string }) {
  return (
    <>
      <Section id="article" title="المقال" icon="edit">
        <Field label="العنوان" field="title" count={d.title.length} max={65}>
          <input className="pt-input st-title-input" value={d.title} onChange={e => set({ title: e.target.value })} placeholder="عنوان يعد القارئ بفائدة واضحة" />
        </Field>
        <Field label="الوصف المختصر" field="excerpt" hint="يظهر تحت العنوان في قوقل وفي بطاقة المقال." count={d.excerpt.length} max={160}>
          <AutoText value={d.excerpt} onChange={v => set({ excerpt: v })} minRows={2} />
        </Field>
        <BodyEditor value={d.body} onChange={body => set({ body })} />
      </Section>

      <Section id="seo" title="الظهور في قوقل" icon="search">
        <Serp d={d} />
        <div className="pt-form-grid" style={{ marginTop: '1rem' }}>
          <SlugField value={d.slug} onChange={slug => set({ slug })} base="/insights" from={d.keywords?.[0] || d.title} liveSlug={liveSlug} />
          <Field label="الموضوع" half field="topic">
            <input className="pt-input" list="st-topics" value={d.topic} onChange={e => set({ topic: e.target.value })} />
            <datalist id="st-topics">{topics.map(t => <option key={t} value={t} />)}</datalist>
          </Field>
          <Field label="تاريخ النشر" half field="date">
            <input className="pt-input" type="date" dir="ltr" value={insightDateToIso(d.date)} onChange={e => set({ date: isoToInsightDate(e.target.value) })} />
          </Field>
          <Field label="الكلمات المفتاحية" field="keywords" hint="الأولى (★) هي الكلمة الرئيسية التي نقيس عليها. افصل بفاصلة أو Enter.">
            <TagInput tags={d.keywords} onChange={keywords => set({ keywords })} placeholder="مثال: تسويق رقمي الرياض" starFirst="الكلمة الرئيسية" />
          </Field>
        </div>
      </Section>

      <Section id="faq" title="أسئلة شائعة" icon="guide" hint="تظهر أسفل المقال وكنتائج موسّعة في قوقل.">
        <div id="f-faqs" data-field="faqs" className="st-faqs">
          {(d.faqs ?? []).map((f, i) => (
            <div key={i} className="st-faq">
              <input className="pt-input" value={f.q} placeholder="السؤال كما يكتبه الناس في قوقل" onChange={e => set({ faqs: d.faqs!.map((x, j) => (j === i ? { ...x, q: e.target.value } : x)) })} />
              <AutoText value={f.a} minRows={2} placeholder="إجابة مباشرة في جملتين أو ثلاث" onChange={a => set({ faqs: d.faqs!.map((x, j) => (j === i ? { ...x, a } : x)) })} />
              <button type="button" className="pt-btn pt-btn-ghost pt-btn-sm" onClick={() => set({ faqs: d.faqs!.filter((_, j) => j !== i) })}><Icon name="trash" size={14} /> حذف السؤال</button>
            </div>
          ))}
          <button type="button" className="pt-btn pt-btn-sm st-add" onClick={() => set({ faqs: [...(d.faqs ?? []), { q: '', a: '' }] })}><Icon name="plus" size={15} /> سؤال جديد</button>
        </div>
      </Section>
    </>
  )
}
