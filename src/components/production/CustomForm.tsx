'use client'

/** The custom production package request — posts to /api/site/inquiry, lands in the portal. */
import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import type { ProductionPage } from '@/lib/production'

type Opts = ProductionPage['form']
type Errors = Record<string, string>

function Radios({ name, options, value, onChange }: { name: string; options: string[]; value: string; onChange: (v: string) => void }) {
  return (
    <div className="pd-radios" role="radiogroup">
      {options.map(o => (
        <label key={o} className="pd-choice">
          <input type="radio" name={name} value={o} checked={value === o} onChange={() => onChange(o)} />
          <span>{o}</span>
        </label>
      ))}
    </div>
  )
}

function F({ label, req, error, children, wide, id }: { label: string; req?: boolean; error?: string; children: React.ReactNode; wide?: boolean; id?: string }) {
  return (
    <div className={`pd-f${wide ? ' pd-f-wide' : ''}`} data-error={error ? 'true' : undefined} id={id ? `pd-f-${id}` : undefined}>
      <span className="pd-label">{label}{req && <i aria-hidden="true"> *</i>}</span>
      {children}
      {error && <span className="pd-err" role="alert">{error}</span>}
    </div>
  )
}

export function CustomForm({ options: o, packages, initialPackage, whatsapp }: { options: Opts; packages: { id: string; name: string; price: string }[]; initialPackage?: string; whatsapp: string }) {
  const started = useRef(0)
  const [v, setV] = useState({
    name: '', company: '', phone: '', email: '', contactMethod: 'واتساب', contactTime: o.contactTimes[0] ?? '',
    sector: '', socials: '', hasIdentity: '', services: [] as string[],
    reels: o.reels[0] ?? '', photos: o.photos[0] ?? '', location: o.locations[0] ?? '', budget: o.budgets[0] ?? '',
    contractType: 'شهري', talent: 'لم نحدد', startWhen: o.starts[0] ?? '', details: '', refLinks: '', consent: false,
    package: initialPackage ?? '', website: '',
  })
  const [errors, setErrors] = useState<Errors>({})
  const [state, setState] = useState<'idle' | 'sending' | 'done' | 'error'>('idle')
  const [msg, setMsg] = useState('')
  const [ref, setRef] = useState('')
  useEffect(() => { started.current = Date.now() }, [])
  const set = <K extends keyof typeof v>(k: K, val: (typeof v)[K]) => { setV(x => ({ ...x, [k]: val })); if (errors[k as string]) setErrors(e => { const n = { ...e }; delete n[k as string]; return n }) }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    const errs: Errors = {}
    if (v.name.trim().length < 2) errs.name = 'اكتب اسمك'
    if (!v.company.trim()) errs.company = 'اكتب اسم الشركة أو العلامة'
    if (v.phone.replace(/\D/g, '').length < 9) errs.phone = 'رقم الجوال غير صحيح — مثال: 05XXXXXXXX'
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email.trim())) errs.email = 'البريد الإلكتروني غير صحيح'
    if (!v.sector) errs.sector = 'اختر القطاع'
    if (v.details.trim().length < 10) errs.details = 'صف مشروعك في سطر أو سطرين على الأقل'
    if (!v.consent) errs.consent = 'نحتاج موافقتك على التواصل معك بخصوص الطلب'
    setErrors(errs)
    if (Object.keys(errs).length) {
      document.getElementById(`pd-f-${Object.keys(errs)[0]}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      return
    }
    setState('sending')
    try {
      const res = await fetch('/api/site/inquiry', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...v, elapsed: Date.now() - started.current }) })
      const r = (await res.json().catch(() => ({}))) as { ok?: boolean; ref?: string; error?: string; errors?: Errors }
      if (!res.ok) {
        if (r.errors) setErrors(r.errors)
        setMsg(r.error ?? 'تعذّر الإرسال — حاول مرة أخرى.')
        setState('error')
        return
      }
      setRef(r.ref ?? '')
      setState('done')
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch {
      setMsg('تعذّر الاتصال — تحقق من الإنترنت وحاول مرة أخرى.')
      setState('error')
    }
  }

  if (state === 'done') {
    return (
      <div className="pd-form pd-done" role="status">
        <span className="pd-done-mark" aria-hidden="true" />
        <h2>وصلنا طلبك{v.name ? `، ${v.name.split(' ')[0]}` : ''}</h2>
        <p>سنتواصل معك {v.contactMethod === 'بريد' ? 'بالبريد' : v.contactMethod === 'مكالمة' ? 'باتصال' : 'على واتساب'} لنحدد موعد الاستشارة التشخيصية، ثم يصلك العرض المكتوب خلال ٤٨ ساعة منها.</p>
        {ref && <p className="pd-ref">رقم طلبك: <b dir="ltr">{ref}</b></p>}
        <div className="pd-actions" style={{ justifyContent: 'center' }}>
          {whatsapp && <a className="pd-btn pd-btn-primary" href={`https://wa.me/${whatsapp}?text=${encodeURIComponent(`السلام عليكم، أرسلت طلب باقة إنتاج${ref ? ` رقم ${ref}` : ''}`)}`} target="_blank" rel="noreferrer">تابع على واتساب</a>}
          <Link className="pd-btn pd-btn-line" href="/work">شاهد أعمالنا</Link>
        </div>
      </div>
    )
  }

  return (
    <form className="pd-form" onSubmit={submit} noValidate>
      <input type="text" name="website" value={v.website} onChange={e => set('website', e.target.value)} tabIndex={-1} autoComplete="off" className="pd-hp" aria-hidden="true" />

      {packages.length > 0 && (
        <div className="pd-pkgpick">
          <span className="pd-label">الباقة</span>
          <div className="pd-radios">
            {packages.map(p => (
              <label key={p.id} className="pd-choice pd-choice-pkg">
                <input type="radio" name="package" checked={v.package === p.id} onChange={() => set('package', p.id)} />
                <span><b>{p.name}</b><small>{p.price} ر.س</small></span>
              </label>
            ))}
            <label className="pd-choice pd-choice-pkg">
              <input type="radio" name="package" checked={!v.package} onChange={() => set('package', '')} />
              <span><b>باقة مخصصة</b><small>حسب الاستشارة</small></span>
            </label>
          </div>
        </div>
      )}

      <fieldset className="pd-step">
        <legend><span>١</span> بياناتك</legend>
        <div className="pd-fields">
          <F label="الاسم الكامل" req error={errors.name} id="name"><input className="pd-input" value={v.name} onChange={e => set('name', e.target.value)} autoComplete="name" /></F>
          <F label="الشركة أو العلامة" req error={errors.company} id="company"><input className="pd-input" value={v.company} onChange={e => set('company', e.target.value)} autoComplete="organization" /></F>
          <F label="رقم الجوال" req error={errors.phone} id="phone"><input className="pd-input" dir="ltr" type="tel" inputMode="tel" placeholder="05X XXX XXXX" value={v.phone} onChange={e => set('phone', e.target.value)} autoComplete="tel" /></F>
          <F label="البريد الإلكتروني" req error={errors.email} id="email"><input className="pd-input" dir="ltr" type="email" placeholder="name@company.com" value={v.email} onChange={e => set('email', e.target.value)} autoComplete="email" /></F>
          <F label="طريقة التواصل المفضلة"><Radios name="contactMethod" options={['مكالمة', 'واتساب', 'بريد']} value={v.contactMethod} onChange={x => set('contactMethod', x)} /></F>
          <F label="الوقت المفضل للاتصال">
            <select className="pd-input" value={v.contactTime} onChange={e => set('contactTime', e.target.value)}>{o.contactTimes.map(x => <option key={x}>{x}</option>)}</select>
          </F>
        </div>
      </fieldset>

      <fieldset className="pd-step">
        <legend><span>٢</span> عن نشاطك</legend>
        <div className="pd-fields">
          <F label="القطاع" req error={errors.sector} id="sector">
            <select className="pd-input" value={v.sector} onChange={e => set('sector', e.target.value)}>
              <option value="">اختر القطاع</option>
              {o.sectors.map(x => <option key={x}>{x}</option>)}
            </select>
          </F>
          <F label="روابط حساباتك على المنصات"><input className="pd-input" dir="ltr" placeholder="instagram.com/…" value={v.socials} onChange={e => set('socials', e.target.value)} /></F>
          <F label="هل لديك هوية بصرية جاهزة؟" wide>
            <Radios name="hasIdentity" options={['نعم', 'جزئياً', 'لا']} value={v.hasIdentity} onChange={x => set('hasIdentity', x)} />
            {(v.hasIdentity === 'لا' || v.hasIdentity === 'جزئياً') && <span className="pd-hint">إن لم تكن لديك هوية، ننصحك بالبدء <Link href="/services/brand-identity">برحلة الهوية البصرية</Link>.</span>}
          </F>
        </div>
      </fieldset>

      <fieldset className="pd-step">
        <legend><span>٣</span> ما الذي تحتاجه؟</legend>
        <p className="pd-hint">يمكنك اختيار أكثر من خدمة.</p>
        <div className="pd-checks-grid">
          {o.services.map(s => (
            <label key={s} className="pd-choice">
              <input type="checkbox" checked={v.services.includes(s)} onChange={e => set('services', e.target.checked ? [...v.services, s] : v.services.filter(x => x !== s))} />
              <span>{s}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="pd-step">
        <legend><span>٤</span> حجم العمل</legend>
        <div className="pd-fields">
          {([['reels', 'عدد الريلز المتوقع شهرياً', o.reels], ['photos', 'عدد الصور المتوقع شهرياً', o.photos], ['location', 'مكان التصوير', o.locations], ['budget', 'الميزانية الشهرية التقريبية', o.budgets]] as const).map(([k, label, opts]) => (
            <F key={k} label={label}>
              <select className="pd-input" value={v[k]} onChange={e => set(k, e.target.value)}>{opts.map(x => <option key={x}>{x}</option>)}</select>
            </F>
          ))}
          <F label="نوع التعاقد"><Radios name="contractType" options={['شهري', 'مشروع لمرة واحدة']} value={v.contractType} onChange={x => set('contractType', x)} /></F>
          <F label="هل يلزم ممثلون أو مواهب؟"><Radios name="talent" options={['نعم', 'لا', 'لم نحدد']} value={v.talent} onChange={x => set('talent', x)} /></F>
          <F label="متى تريد البدء؟" wide>
            <select className="pd-input" value={v.startWhen} onChange={e => set('startWhen', e.target.value)}>{o.starts.map(x => <option key={x}>{x}</option>)}</select>
          </F>
        </div>
      </fieldset>

      <fieldset className="pd-step">
        <legend><span>٥</span> تفاصيل إضافية</legend>
        <div className="pd-fields">
          <F label="صف مشروعك والأفكار التي في ذهنك" req error={errors.details} wide id="details">
            <textarea className="pd-input" rows={5} value={v.details} onChange={e => set('details', e.target.value)} placeholder="مثال: مطعم جديد في حي الملقا، نريد محتوى أسبوعياً للافتتاح وبعده…" />
          </F>
          <F label="روابط أعمال تعجبك (اختياري)" wide><input className="pd-input" dir="ltr" value={v.refLinks} onChange={e => set('refLinks', e.target.value)} /></F>
        </div>
        <div className="pd-consent" data-error={errors.consent ? 'true' : undefined} id="pd-f-consent">
          <label className="pd-choice pd-choice-plain">
            <input type="checkbox" checked={v.consent} onChange={e => set('consent', e.target.checked)} />
            <span>أوافق على التواصل معي بخصوص هذا الطلب، وعلى <Link href="/privacy" target="_blank">سياسة الخصوصية</Link>. بياناتي تُستخدم للرد على طلبي فقط. *</span>
          </label>
          {errors.consent && <span className="pd-err" role="alert">{errors.consent}</span>}
        </div>
      </fieldset>

      {state === 'error' && <p className="pd-form-msg" role="alert">{msg}</p>}
      <button type="submit" className="pd-btn pd-btn-primary pd-submit" disabled={state === 'sending'}>{state === 'sending' ? 'نرسل طلبك…' : 'أرسل الطلب'}</button>
    </form>
  )
}
