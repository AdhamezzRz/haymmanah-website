import { notFound } from 'next/navigation'
import Link from 'next/link'
import type { Metadata } from 'next'
import { getProductionPage, isPreview } from '@/lib/site-content'
import { packagePrice, PRODUCTION_PATH, PRODUCTION_FORM_PATH } from '@/lib/production'
import { BASE_URL, breadcrumbSchema } from '@/lib/schema'
import { JsonLd } from '@/components/seo/JsonLd'
import { DraftBridge } from '@/components/site/DraftBridge'
import { CustomForm } from '@/components/production/CustomForm'
import '../production.css'

export const dynamic = 'force-dynamic'

export async function generateMetadata(): Promise<Metadata> {
  const p = await getProductionPage()
  return {
    title: p?.form.title || 'اطلب باقتك المخصصة',
    description: p?.form.lead,
    alternates: { canonical: `${BASE_URL}${PRODUCTION_FORM_PATH}` },
  }
}

export default async function CustomPackagePage({ searchParams }: { searchParams: Promise<{ package?: string }> }) {
  const p = await getProductionPage()
  if (!p) notFound()
  const { package: pkgId } = await searchParams
  const preview = await isPreview()
  const pkg = p.packages.items.find(x => x.id === pkgId && !x.custom)
  const wa = p.contact.whatsapp ? `https://wa.me/${p.contact.whatsapp}` : null

  return (
    <div className="pd pd-formpage">
      <JsonLd data={breadcrumbSchema([
        { name: 'الرئيسية', url: BASE_URL },
        { name: 'الإنتاج', url: `${BASE_URL}${PRODUCTION_PATH}` },
        { name: p.form.title, url: `${BASE_URL}${PRODUCTION_FORM_PATH}` },
      ])} />
      <div className="pd-wrap">
        <nav className="pd-crumbs pd-crumbs-light" aria-label="مسار الصفحة">
          <Link href="/services">الخدمات</Link><span aria-hidden="true">›</span>
          <Link href={PRODUCTION_PATH}>الإنتاج</Link><span aria-hidden="true">›</span>
          <span aria-current="page">{pkg ? `باقة ${pkg.name}` : 'باقتك المخصصة'}</span>
        </nav>
        <header className="pd-form-head">
          <h1 className="pd-h1">{pkg ? `احجز باقة ${pkg.name}` : p.form.title}</h1>
          <p className="pd-lead">{p.form.lead}</p>
          <p className="pd-req">الحقول المعلّمة بنجمة (*) مطلوبة.</p>
        </header>
        <div className="pd-form-grid">
          <CustomForm
            options={p.form}
            packages={p.packages.items.filter(x => !x.custom).map(x => ({ id: x.id, name: x.name, price: `${packagePrice(x).prefix ?? ''} ${packagePrice(x).main}`.trim() }))}
            initialPackage={pkg?.id}
            whatsapp={p.contact.whatsapp}
          />
          <aside className="pd-aside">
            <div className="pd-aside-card pd-band">
              <h2>ماذا يحدث بعد الإرسال؟</h2>
              <ol>
                {p.form.after.map((s, i) => (
                  <li key={i}><b>{(i + 1).toLocaleString('ar-SA')} · {s.title}</b><span>{s.text}</span></li>
                ))}
              </ol>
            </div>
            <div className="pd-aside-card">
              <h2>ملاحظات</h2>
              <ul>{p.form.notes.filter(Boolean).map((n, i) => <li key={i}>{n}</li>)}</ul>
              {wa && <p>تفضّل التواصل مباشرة؟ <a href={wa} target="_blank" rel="noreferrer">واتساب القسم</a></p>}
            </div>
          </aside>
        </div>
      </div>
      {preview && <DraftBridge />}
    </div>
  )
}
