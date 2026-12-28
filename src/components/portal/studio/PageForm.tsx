'use client'

/**
 * Form column for the production department page. Every section mirrors a
 * section of the public page; focusing a section scrolls the live preview to it.
 */
import { useEffect, useState } from 'react'
import { Icon } from '../Icon'
import { Section, Field, AutoText, ListEditor } from './Fields'
import { VideoSlot } from './Forms'
import { MediaPicker } from './MediaLibrary'
import { sapi, thumb, useMedia } from './client'
import { PROD_ICONS, packagePrice, PRODUCTION_FORM_PATH, type ProdCategory, type ProdPackage, type ProdPhase, type ProdPortfolioItem, type ProdReel, type ProdService, type ProdWork } from '@/lib/production'
import type { PageData } from '@/portal/studio/shared'
import type { DocSummary } from '@/portal/studio/summary'

type Set = (p: Partial<PageData>) => void

/** Ordered list of objects with move / remove / add. */
function Rows<T>({ items, onChange, render, make, addLabel, title }: {
  items: T[]; onChange: (v: T[]) => void; render: (it: T, set: (p: Partial<T>) => void, i: number) => React.ReactNode
  make: () => T; addLabel: string; title?: (it: T, i: number) => string
}) {
  const move = (i: number, d: number) => {
    const j = i + d
    if (j < 0 || j >= items.length) return
    const next = [...items]; [next[i], next[j]] = [next[j], next[i]]; onChange(next)
  }
  return (
    <div className="st-rows">
      {items.map((it, i) => (
        <div key={i} className="st-row">
          <div className="st-row-head">
            <span className="st-list-n">{(i + 1).toLocaleString('ar-SA')}</span>
            <strong dir="auto">{title?.(it, i)}</strong>
            <button type="button" className="pt-btn pt-btn-ghost pt-btn-icon pt-btn-sm" onClick={() => move(i, -1)} aria-label="لأعلى" disabled={i === 0}><Icon name="chevronDown" size={15} style={{ transform: 'rotate(180deg)' }} /></button>
            <button type="button" className="pt-btn pt-btn-ghost pt-btn-icon pt-btn-sm" onClick={() => move(i, 1)} aria-label="لأسفل" disabled={i === items.length - 1}><Icon name="chevronDown" size={15} /></button>
            <button type="button" className="pt-btn pt-btn-ghost pt-btn-icon pt-btn-sm" onClick={() => onChange(items.filter((_, j) => j !== i))} aria-label="حذف"><Icon name="close" size={15} /></button>
          </div>
          {render(it, p => onChange(items.map((x, j) => (j === i ? { ...x, ...p } : x))), i)}
        </div>
      ))}
      <button type="button" className="pt-btn pt-btn-sm st-add" onClick={() => onChange([...items, make()])}><Icon name="plus" size={15} /> {addLabel}</button>
    </div>
  )
}

function Text({ value, onChange, placeholder, max, dir }: { value: string; onChange: (v: string) => void; placeholder?: string; max?: number; dir?: 'ltr' }) {
  return <input className="pt-input" dir={dir} value={value} placeholder={placeholder} maxLength={max} onChange={e => onChange(e.target.value)} />
}

function useCases() {
  const [cases, setCases] = useState<{ slug: string; title: string }[]>([])
  useEffect(() => {
    sapi<{ docs: DocSummary[] }>('/docs?kind=work').then(r => setCases(r.docs.filter(d => d.livePath).map(d => ({ slug: d.slug, title: d.title })))).catch(() => {})
  }, [])
  return cases
}

function CaseSelect({ value, onChange, cases }: { value?: string; onChange: (slug?: string, title?: string) => void; cases: { slug: string; title: string }[] }) {
  return (
    <select className="pt-select" value={value ?? ''} onChange={e => onChange(e.target.value || undefined, cases.find(c => c.slug === e.target.value)?.title)}>
      <option value="">— بدون ربط —</option>
      {cases.map(c => <option key={c.slug} value={c.slug}>{c.title}</option>)}
    </select>
  )
}

function Wall({ items, onChange }: { items: PageData['wall']; onChange: (v: PageData['wall']) => void }) {
  const { bySrc } = useMedia()
  const [picking, setPicking] = useState(false)
  return (
    <div className="st-wall">
      {items.map((v, i) => {
        const m = bySrc.get(v.video)
        return (
          <div key={v.video + i} className="st-wall-item" data-conflict={m?.people ? 'true' : undefined} style={{ background: m?.color }}>
            <img src={thumb(v.poster, 256)} alt="" />
            {m?.people && <span className="st-badge st-badge-warn">فيه أشخاص</span>}
            <button type="button" onClick={() => onChange(items.filter((_, j) => j !== i))} aria-label="إزالة"><Icon name="close" size={13} /></button>
          </div>
        )
      })}
      {items.length < 6 && <button type="button" className="st-gadd" onClick={() => setPicking(true)}><Icon name="plus" size={18} /> لقطة صامتة</button>}
      {picking && <MediaPicker kind="video" multiple title="لقطات صامتة للواجهة — بلا أشخاص"
        disabled={x => (x.people ? 'فيه أشخاص' : !x.poster ? 'بلا صورة غلاف' : items.some(v => v.video === x.src) ? 'مضافة' : null)}
        onClose={() => setPicking(false)}
        onPick={xs => { onChange([...items, ...xs.map(x => ({ video: x.src, poster: x.poster ?? '' }))].slice(0, 6)); setPicking(false) }} />}
    </div>
  )
}

function ReelVideo({ it, set }: { it: { video: string; poster: string }; set: (p: { video: string; poster: string }) => void }) {
  const [picking, setPicking] = useState(false)
  return (
    <>
    <button type="button" className="st-reel-thumb" onClick={() => setPicking(true)} title="تغيير الفيديو">
      {it.poster ? <img src={thumb(it.poster, 256)} alt="" /> : <Icon name="film" size={22} />}
      <span><Icon name="refresh" size={12} /></span>
    </button>
      {picking && <MediaPicker kind="video" title="فيديو من إنتاجنا" disabled={x => (!x.poster ? 'بلا صورة غلاف' : null)}
        onClose={() => setPicking(false)} onPick={([x]) => { set({ video: x.src, poster: x.poster ?? '' }); setPicking(false) }} />}
    </>
  )
}

function WorkImage({ it, set }: { it: ProdWork; set: (p: Partial<ProdWork>) => void }) {
  const [picking, setPicking] = useState(false)
  return (
    <div className="st-logo">
      <div className="st-logo-box" style={{ width: 96, height: 72, padding: 0, overflow: 'hidden' }}>{it.image ? <img src={thumb(it.image, 256)} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <Icon name="image" size={20} />}</div>
      <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
        <button type="button" className="pt-btn pt-btn-sm" onClick={() => setPicking(true)}>{it.image ? 'تغيير الصورة' : 'صورة خاصة'}</button>
        {it.image && <button type="button" className="pt-btn pt-btn-ghost pt-btn-sm" onClick={() => set({ image: undefined })}>إزالة</button>}
        {!it.image && <span className="pt-help">بدونها تُستخدم صورة غلاف دراسة الحالة.</span>}
      </div>
      {picking && <MediaPicker kind="image" title="صورة البطاقة" onClose={() => setPicking(false)} onPick={([m]) => { set({ image: m.src }); setPicking(false) }} />}
    </div>
  )
}

function PackageEditor({ p, set }: { p: ProdPackage; set: (x: Partial<ProdPackage>) => void }) {
  const price = packagePrice(p)
  return (
    <div className="pt-form-grid">
      <Field label="الترقيم" half><Text value={p.label} onChange={v => set({ label: v })} placeholder="الباقة ٠١" /></Field>
      <Field label="اسم الباقة" half><Text value={p.name} onChange={v => set({ name: v })} placeholder="نمو" /></Field>
      {!p.custom && (
        <>
          <Field label="السعر من (ر.س)" half hint="شهرياً، بدون الضريبة"><input className="pt-input pt-num" type="number" dir="ltr" min={0} step={100} value={p.priceFrom ?? ''} onChange={e => set({ priceFrom: e.target.value ? Number(e.target.value) : undefined })} /></Field>
          <Field label="إلى (اختياري)" half hint="اتركه فارغاً لعرض «من …»"><input className="pt-input pt-num" type="number" dir="ltr" min={0} step={100} value={p.priceTo ?? ''} onChange={e => set({ priceTo: e.target.value ? Number(e.target.value) : undefined })} /></Field>
        </>
      )}
      {(p.custom || (!p.priceFrom && !p.priceTo)) && <Field label="نص السعر" half><Text value={p.priceText ?? ''} onChange={v => set({ priceText: v || undefined })} placeholder="حسب الاستشارة" /></Field>}
      <Field label="سطر تحت السعر" half><Text value={p.priceNote} onChange={v => set({ priceNote: v })} placeholder="ريال / شهرياً · بدون الضريبة" /></Field>
      <Field label="معاينة السعر" half><div className="st-price-preview">{price.prefix && <small>{price.prefix}</small>} {price.main}</div></Field>
      <Field label="زر الحجز" half><Text value={p.cta} onChange={v => set({ cta: v })} /></Field>
      {!p.custom && (
        <Field label="تمييز" half>
          <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'center', flexWrap: 'wrap' }}>
            <label className="pt-switch"><input type="checkbox" checked={!!p.featured} onChange={e => set({ featured: e.target.checked || undefined })} /> بطاقة مميزة</label>
            {p.featured && <input className="pt-input" style={{ width: 150 }} value={p.badge ?? ''} placeholder="الأكثر طلباً" onChange={e => set({ badge: e.target.value || undefined })} />}
          </div>
        </Field>
      )}
      <Field label="ما تشمله الباقة">
        <ListEditor items={p.features} onChange={v => set({ features: v })} placeholder="مثال: ٨ ريلز" addLabel="إضافة بند" />
      </Field>
    </div>
  )
}

export function PageForm({ d, set, onSection }: { d: PageData; set: Set; onSection: (id: string) => void }) {
  const cases = useCases()
  const { bySrc } = useMedia()
  const sec = (id: string, preview: string, node: React.ReactNode) => (
    <div onFocusCapture={() => onSection(preview)} onClick={e => { if ((e.target as HTMLElement).closest('header')) onSection(preview) }}>{node}</div>
  )
  const unanswered = d.faqs.filter(f => f.q.trim() && !f.a.trim()).length
  return (
    <>
      <div className="st-page-links">
        <a href="/services/production" target="_blank" rel="noreferrer" className="pt-btn pt-btn-sm"><Icon name="globe" size={14} /> الصفحة المنشورة</a>
        <a href={`/api/studio/preview?path=${encodeURIComponent(PRODUCTION_FORM_PATH)}`} target="_blank" rel="noreferrer" className="pt-btn pt-btn-sm"><Icon name="list" size={14} /> معاينة الاستمارة</a>
        <a href="/portal/inquiries" className="pt-btn pt-btn-sm"><Icon name="mail" size={14} /> الطلبات الواردة</a>
      </div>

      {sec('hero', 'pr-hero', (
        <Section id="hero" title="الواجهة" icon="heading" hint="أول ما يراه الزائر: العنوان، وجملة الفائدة، والزران.">
          <div className="pt-form-grid" id="f-hero" data-field="hero">
            <Field label="سطر صغير فوق العنوان" half><Text value={d.hero.eyebrow} onChange={v => set({ hero: { ...d.hero, eyebrow: v } })} /></Field>
            <Field label="العنوان" half><input className="pt-input st-title-input" value={d.hero.title} onChange={e => set({ hero: { ...d.hero, title: e.target.value } })} /></Field>
            <Field label="تكملة العنوان (بالذهبي)"><Text value={d.hero.highlight} onChange={v => set({ hero: { ...d.hero, highlight: v } })} /></Field>
            <Field label="جملة الفائدة" hint="ما الذي يحصل عليه العميل من القسم؟ جملة أو جملتان." count={d.hero.lead.length} max={220}>
              <AutoText value={d.hero.lead} onChange={v => set({ hero: { ...d.hero, lead: v } })} minRows={2} />
            </Field>
            <Field label="الزر الرئيسي" half><Text value={d.hero.ctaPrimary} onChange={v => set({ hero: { ...d.hero, ctaPrimary: v } })} /></Field>
            <Field label="الزر الثانوي" half><Text value={d.hero.ctaSecondary} onChange={v => set({ hero: { ...d.hero, ctaSecondary: v } })} /></Field>
          </div>
        </Section>
      ))}

      {sec('video', 'pr-hero', (
        <Section id="video" title="الشو ريل واللقطات" icon="film" hint="الشو ريل يشتغل بالصوت عند الضغط. اللقطات الصامتة تتحرك في الواجهة — بلا أشخاص فقط.">
          <div className="st-vslots" id="f-showreel" data-field="showreel">
            <VideoSlot label="شو ريل القسم" hint="فيديو كامل العرض يُفتح بالصوت. إلى أن يُرفع تعرض الواجهة اللقطات الصامتة." value={d.showreel} onChange={v => set({ showreel: v })} muted={false} bySrc={bySrc} />
          </div>
          <Field label="لقطات الواجهة الصامتة" field="wall" hint="حتى ٦ لقطات قصيرة، تعمل تلقائياً بلا صوت.">
            <Wall items={d.wall} onChange={v => set({ wall: v })} />
          </Field>
        </Section>
      ))}

      {sec('services', 'pr-services', (
        <Section id="services" title="خدمات الإنتاج" icon="camera">
          <Field label="عنوان القسم"><Text value={d.services.title} onChange={v => set({ services: { ...d.services, title: v } })} /></Field>
          <div id="f-services" data-field="services">
            <Rows<ProdService> items={d.services.items} onChange={items => set({ services: { ...d.services, items } })} addLabel="خدمة" title={x => x.title}
              make={() => ({ icon: 'camera', title: '', text: '' })}
              render={(x, s) => (
                <div className="pt-form-grid">
                  <Field label="الاسم" half><Text value={x.title} onChange={v => s({ title: v })} /></Field>
                  <Field label="الأيقونة" half>
                    <select className="pt-select" value={x.icon} onChange={e => s({ icon: e.target.value })}>
                      {Object.entries(PROD_ICONS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                    </select>
                  </Field>
                  <Field label="الوصف (سطران)" count={x.text.length} max={160}><AutoText value={x.text} onChange={v => s({ text: v })} minRows={2} /></Field>
                </div>
              )} />
          </div>
          <Field label="بطاقة «ضمن رحلة الهوية البصرية»">
            <label className="pt-switch" style={{ marginBottom: '0.6rem' }}><input type="checkbox" checked={d.identity.show} onChange={e => set({ identity: { ...d.identity, show: e.target.checked } })} /> إظهار البطاقة</label>
            {d.identity.show && (
              <div className="pt-form-grid">
                <Field label="الشارة" half><Text value={d.identity.badge} onChange={v => set({ identity: { ...d.identity, badge: v } })} /></Field>
                <Field label="العنوان" half><Text value={d.identity.title} onChange={v => set({ identity: { ...d.identity, title: v } })} /></Field>
                <Field label="النص"><Text value={d.identity.text} onChange={v => set({ identity: { ...d.identity, text: v } })} /></Field>
                <Field label="نص الرابط" half><Text value={d.identity.linkLabel} onChange={v => set({ identity: { ...d.identity, linkLabel: v } })} /></Field>
                <Field label="يفتح صفحة" half hint="رابط داخل الموقع يبدأ بـ /"><Text dir="ltr" value={d.identity.href} onChange={v => set({ identity: { ...d.identity, href: v } })} /></Field>
              </div>
            )}
          </Field>
        </Section>
      ))}

      {sec('journey', 'pr-journey', (
        <Section id="journey" title="رحلة الإنتاج" icon="layers" hint="المراحل وخطوات كل مرحلة ومخرجاتها التي يعتمدها العميل.">
          <div className="pt-form-grid">
            <Field label="العنوان"><Text value={d.journey.title} onChange={v => set({ journey: { ...d.journey, title: v } })} /></Field>
            <Field label="السطر التعريفي"><Text value={d.journey.lead} onChange={v => set({ journey: { ...d.journey, lead: v } })} /></Field>
          </div>
          <Rows<ProdPhase> items={d.journey.phases} onChange={phases => set({ journey: { ...d.journey, phases } })} addLabel="مرحلة" title={x => x.title}
            make={() => ({ title: '', subtitle: '', steps: [], outputs: '' })}
            render={(ph, s) => (
              <div className="pt-form-grid">
                <Field label="اسم المرحلة" half><Text value={ph.title} onChange={v => s({ title: v })} /></Field>
                <Field label="وصفها" half><Text value={ph.subtitle} onChange={v => s({ subtitle: v })} /></Field>
                <Field label="الخطوات">
                  <div className="st-pairs">
                    {ph.steps.map((st, i) => (
                      <div key={i} className="st-pair">
                        <input className="pt-input" value={st.title} placeholder="الخطوة" onChange={e => s({ steps: ph.steps.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)) })} />
                        <input className="pt-input" value={st.text} placeholder="شرح مختصر" onChange={e => s({ steps: ph.steps.map((x, j) => (j === i ? { ...x, text: e.target.value } : x)) })} />
                        <button type="button" className="pt-btn pt-btn-ghost pt-btn-icon pt-btn-sm" onClick={() => s({ steps: ph.steps.filter((_, j) => j !== i) })} aria-label="حذف"><Icon name="close" size={15} /></button>
                      </div>
                    ))}
                    <button type="button" className="pt-btn pt-btn-sm st-add" onClick={() => s({ steps: [...ph.steps, { title: '', text: '' }] })}><Icon name="plus" size={15} /> خطوة</button>
                  </div>
                </Field>
                <Field label="المخرجات"><Text value={ph.outputs} onChange={v => s({ outputs: v })} placeholder="مثال: نموذج موجز، سيناريو، جدول تصوير" /></Field>
              </div>
            )} />
        </Section>
      ))}

      {sec('reels', 'pr-reels', (
        <Section id="reels" title="من إنتاجنا" icon="play" hint="مقاطع قصيرة تُفتح بالصوت عند الضغط — مناسبة لمن يظهر وجهه.">
          <div className="pt-form-grid">
            <Field label="العنوان" half><Text value={d.reels.title} onChange={v => set({ reels: { ...d.reels, title: v } })} /></Field>
            <Field label="السطر التعريفي" half><Text value={d.reels.lead} onChange={v => set({ reels: { ...d.reels, lead: v } })} /></Field>
          </div>
          <div id="f-reels" data-field="reels">
            <Rows<ProdReel> items={d.reels.items} onChange={items => set({ reels: { ...d.reels, items } })} addLabel="مقطع" title={x => x.client}
              make={() => ({ video: '', poster: '', client: '', sector: '' })}
              render={(x, s) => (
                <div className="st-reel-row">
                  <ReelVideo it={x} set={s} />
                  <div className="pt-form-grid">
                    <Field label="العميل" half><Text value={x.client} onChange={v => s({ client: v })} /></Field>
                    <Field label="القطاع" half><Text value={x.sector} onChange={v => s({ sector: v })} placeholder="عيادات" /></Field>
                    <Field label="دراسة الحالة" hint="البطاقة تفتح صفحتها."><CaseSelect value={x.workSlug} cases={cases} onChange={slug => s({ workSlug: slug })} /></Field>
                  </div>
                </div>
              )} />
          </div>
        </Section>
      ))}

      {sec('portfolio', 'pr-portfolio', (
        <Section id="portfolio" title="أعمال قسم التصوير" icon="film" hint={`${d.portfolio.categories.reduce((n, c) => n + c.items.length, 0).toLocaleString('ar-SA')} عمل في ${d.portfolio.categories.filter(c => c.items.length).length.toLocaleString('ar-SA')} تصنيف. كل عمل يُفتح بالصوت عند الضغط، والتصنيف الفارغ لا يظهر.`}>
          <div className="pt-form-grid">
            <Field label="العنوان" half><Text value={d.portfolio.title} onChange={v => set({ portfolio: { ...d.portfolio, title: v } })} /></Field>
            <Field label="السطر التعريفي" half><Text value={d.portfolio.lead} onChange={v => set({ portfolio: { ...d.portfolio, lead: v } })} /></Field>
          </div>
          <div className="st-policy"><Icon name="shield" size={18} /><span>اسم العميل يُكتب فقط إن كان معروفاً وموافقاً على النشر. الأعمال هنا لا تعمل تلقائياً، فلا مانع من ظهور الأشخاص فيها.</span></div>
          <div id="f-portfolio" data-field="portfolio">
            <Rows<ProdCategory> items={d.portfolio.categories} onChange={categories => set({ portfolio: { ...d.portfolio, categories } })} addLabel="تصنيف"
              title={c => `${c.label || 'تصنيف بلا اسم'} · ${c.items.length.toLocaleString('ar-SA')}`}
              make={() => ({ id: `c${Date.now().toString(36)}`, label: '', items: [] })}
              render={(c, sc) => (
                <>
                  <Field label="اسم التصنيف"><Text value={c.label} onChange={v => sc({ label: v })} placeholder="مطاعم ومقاهي" max={40} /></Field>
                  <Rows<ProdPortfolioItem> items={c.items} onChange={items => sc({ items })} addLabel="عمل" title={x => x.title || 'عمل بلا عنوان'}
                    make={() => ({ video: '', poster: '', title: '' })}
                    render={(x, s) => (
                      <div className="st-reel-row">
                        <ReelVideo it={x} set={s} />
                        <div className="pt-form-grid">
                          <Field label="العنوان" half><Text value={x.title} onChange={v => s({ title: v })} placeholder="إعلان افتتاح مطعم" max={100} /></Field>
                          <Field label="العميل (اختياري)" half><Text value={x.client ?? ''} onChange={v => s({ client: v || undefined })} max={80} /></Field>
                          <Field label="دراسة الحالة" hint="اسم العميل يصبح رابطاً لها."><CaseSelect value={x.workSlug} cases={cases} onChange={slug => s({ workSlug: slug })} /></Field>
                        </div>
                      </div>
                    )} />
                </>
              )} />
          </div>
        </Section>
      ))}

      {sec('quality', 'pr-quality', (
        <Section id="quality" title="الجودة والمعايير" icon="shield">
          <div id="f-quality" data-field="quality" className="st-sec-body" style={{ padding: 0 }}>
            <Field label="مراحل التسليم"><ListEditor items={d.quality.stages} onChange={v => set({ quality: { ...d.quality, stages: v } })} addLabel="مرحلة" /></Field>
            <Field label="ما نتحقق منه قبل التسليم"><ListEditor items={d.quality.checks} onChange={v => set({ quality: { ...d.quality, checks: v } })} addLabel="بند" /></Field>
            <Field label="المعدات المستخدمة" hint="الكاميرات والإضاءة والصوت. تظهر في الصفحة فقط حين تكتبها.">
              <AutoText value={d.quality.equipment} onChange={v => set({ quality: { ...d.quality, equipment: v } })} minRows={2} placeholder="مثال: كاميرات Sony FX3 · إضاءة Aputure · ميكروفونات Rode" />
            </Field>
          </div>
        </Section>
      ))}

      {sec('packages', 'pr-packages', (
        <Section id="packages" title="الباقات والأسعار" icon="money" hint="زر كل باقة يفتح الاستمارة واسم الباقة محدد فيها مسبقاً.">
          <div className="pt-form-grid">
            <Field label="العنوان" half><Text value={d.packages.title} onChange={v => set({ packages: { ...d.packages, title: v } })} /></Field>
            <Field label="السطر التعريفي" half><Text value={d.packages.lead} onChange={v => set({ packages: { ...d.packages, lead: v } })} /></Field>
          </div>
          <div id="f-packages" data-field="packages">
            <Rows<ProdPackage> items={d.packages.items} onChange={items => set({ packages: { ...d.packages, items } })} addLabel="باقة" title={x => `${x.name} — ${packagePrice(x).prefix ?? ''} ${packagePrice(x).main}`}
              make={() => ({ id: `p${Date.now().toString(36)}`, label: '', name: '', priceNote: 'ريال / شهرياً · بدون الضريبة', features: [], cta: 'احجز هذه الباقة' })}
              render={(x, s) => <PackageEditor p={x} set={s} />} />
          </div>
          <Field label="ملاحظات تحت الباقات" hint="الضريبة، الحد الأدنى، ما لا تشمله الباقات، الإضافات.">
            <ListEditor items={d.packages.notes} onChange={v => set({ packages: { ...d.packages, notes: v } })} addLabel="ملاحظة" />
          </Field>
        </Section>
      ))}

      {sec('works', 'pr-works', (
        <Section id="works" title="أعمال القسم" icon="layers">
          <div className="st-policy"><Icon name="shield" size={18} /><span>النتيجة تُكتب فقط إن قدّمها العميل فعلاً. بدونها تظهر البطاقة بنوع العمل فقط.</span></div>
          <Field label="العنوان"><Text value={d.works.title} onChange={v => set({ works: { ...d.works, title: v } })} /></Field>
          <div id="f-works" data-field="works">
            <Rows<ProdWork> items={d.works.items} onChange={items => set({ works: { ...d.works, items } })} addLabel="عمل" title={x => x.client}
              make={() => ({ client: '', kind: '' })}
              render={(x, s) => (
                <div className="pt-form-grid">
                  <Field label="دراسة الحالة" half><CaseSelect value={x.workSlug} cases={cases} onChange={(slug, title) => s({ workSlug: slug, ...(title && !x.client ? { client: title } : {}) })} /></Field>
                  <Field label="اسم العميل كما يظهر" half><Text value={x.client} onChange={v => s({ client: v })} /></Field>
                  <Field label="نوع العمل" half><Text value={x.kind} onChange={v => s({ kind: v })} placeholder="فيديو تعريفي لعيادة تجميل" /></Field>
                  <Field label="النتيجة الموثّقة (اختياري)" half><Text value={x.result ?? ''} onChange={v => s({ result: v || undefined })} placeholder="اتركها فارغة إن لم تكن موثّقة" /></Field>
                  <Field label="الصورة"><WorkImage it={x} set={s} /></Field>
                </div>
              )} />
          </div>
        </Section>
      ))}

      {sec('faq', 'pr-faq', (
        <Section id="faq" title="الأسئلة الشائعة" icon="quote" hint={unanswered ? `${unanswered.toLocaleString('ar-SA')} سؤال بلا إجابة لن يظهر للزوار حتى تُكتب إجابته.` : 'تظهر في الصفحة وفي نتائج قوقل.'}>
          <div className="st-faqs" id="f-faqs" data-field="faqs">
            {d.faqs.map((f, i) => (
              <div key={i} className="st-faq" data-empty={f.q.trim() && !f.a.trim() ? 'true' : undefined}>
                <input className="pt-input" value={f.q} placeholder="السؤال" onChange={e => set({ faqs: d.faqs.map((x, j) => (j === i ? { ...x, q: e.target.value } : x)) })} />
                <AutoText value={f.a} minRows={2} placeholder="الإجابة — لن يظهر السؤال حتى تُكتب" onChange={v => set({ faqs: d.faqs.map((x, j) => (j === i ? { ...x, a: v } : x)) })} />
                <button type="button" className="pt-btn pt-btn-ghost pt-btn-sm" onClick={() => set({ faqs: d.faqs.filter((_, j) => j !== i) })}><Icon name="trash" size={14} /> حذف</button>
              </div>
            ))}
            <button type="button" className="pt-btn pt-btn-sm st-add" onClick={() => set({ faqs: [...d.faqs, { q: '', a: '' }] })}><Icon name="plus" size={15} /> سؤال</button>
          </div>
        </Section>
      ))}

      {sec('cta', 'pr-cta', (
        <Section id="cta" title="الخاتمة والتواصل" icon="whatsapp">
          <div className="pt-form-grid" id="f-contact" data-field="contact">
            <Field label="جملة الختام" half><Text value={d.cta.title} onChange={v => set({ cta: { ...d.cta, title: v } })} /></Field>
            <Field label="الزر" half><Text value={d.cta.button} onChange={v => set({ cta: { ...d.cta, button: v } })} /></Field>
            <Field label="واتساب القسم" half hint="دولي بدون + — مثال 9665XXXXXXXX"><Text dir="ltr" value={d.contact.whatsapp} onChange={v => set({ contact: { ...d.contact, whatsapp: v.replace(/[^\d]/g, '') } })} /></Field>
            <Field label="بريد القسم (اختياري)" half><Text dir="ltr" value={d.contact.email} onChange={v => set({ contact: { ...d.contact, email: v.trim() } })} placeholder="production@himna.sa" /></Field>
          </div>
        </Section>
      ))}

      {sec('form', 'pr-packages', (
        <Section id="form" title="استمارة الباقة المخصصة" icon="list" hint="الخيارات التي يختار منها العميل. كل طلب يصل إلى «طلبات الموقع» في النظام.">
          <div className="pt-form-grid">
            <Field label="عنوان الاستمارة"><Text value={d.form.title} onChange={v => set({ form: { ...d.form, title: v } })} /></Field>
            <Field label="مقدمتها"><AutoText value={d.form.lead} onChange={v => set({ form: { ...d.form, lead: v } })} minRows={2} /></Field>
          </div>
          {([
            ['services', 'الخدمات (اختيار متعدد)'], ['sectors', 'القطاعات'], ['reels', 'عدد الريلز شهرياً'], ['photos', 'عدد الصور شهرياً'],
            ['locations', 'مكان التصوير'], ['budgets', 'الميزانية الشهرية'], ['starts', 'متى يبدأ'], ['contactTimes', 'وقت الاتصال المفضل'],
          ] as const).map(([k, label]) => (
            <details key={k} className="st-details">
              <summary>{label} <span className="pt-dim">{d.form[k].length.toLocaleString('ar-SA')} خيارات</span></summary>
              <ListEditor items={d.form[k]} onChange={v => set({ form: { ...d.form, [k]: v } })} addLabel="خيار" />
            </details>
          ))}
          <Field label="ماذا يحدث بعد الإرسال">
            <div className="st-pairs">
              {d.form.after.map((st, i) => (
                <div key={i} className="st-pair">
                  <input className="pt-input" value={st.title} onChange={e => set({ form: { ...d.form, after: d.form.after.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)) } })} />
                  <input className="pt-input" value={st.text} onChange={e => set({ form: { ...d.form, after: d.form.after.map((x, j) => (j === i ? { ...x, text: e.target.value } : x)) } })} />
                  <button type="button" className="pt-btn pt-btn-ghost pt-btn-icon pt-btn-sm" onClick={() => set({ form: { ...d.form, after: d.form.after.filter((_, j) => j !== i) } })} aria-label="حذف"><Icon name="close" size={15} /></button>
                </div>
              ))}
              <button type="button" className="pt-btn pt-btn-sm st-add" onClick={() => set({ form: { ...d.form, after: [...d.form.after, { title: '', text: '' }] } })}><Icon name="plus" size={15} /> خطوة</button>
            </div>
          </Field>
          <Field label="ملاحظات جانبية"><ListEditor items={d.form.notes} onChange={v => set({ form: { ...d.form, notes: v } })} addLabel="ملاحظة" /></Field>
        </Section>
      ))}

      {sec('seo', 'pr-hero', (
        <Section id="seo" title="الظهور في قوقل" icon="search">
          <div className="pt-form-grid" id="f-seo" data-field="seo">
            <Field label="عنوان الصفحة في قوقل" count={d.seo.title.length} max={65}><Text value={d.seo.title} onChange={v => set({ seo: { ...d.seo, title: v } })} /></Field>
            <Field label="الوصف" count={d.seo.description.length} max={165}><AutoText value={d.seo.description} onChange={v => set({ seo: { ...d.seo, description: v } })} minRows={2} /></Field>
          </div>
          <div className="st-serp" aria-label="معاينة نتيجة قوقل">
            <div className="st-serp-site"><span className="st-serp-fav">ه</span><span><b>هيمنة</b><small dir="ltr">himna.sa › services › production</small></span></div>
            <div className="st-serp-title">{d.seo.title || d.hero.title} | هيمنة</div>
            <div className="st-serp-desc">{d.seo.description || d.hero.lead}</div>
          </div>
        </Section>
      ))}
    </>
  )
}
