import { notFound } from 'next/navigation'
import Link from 'next/link'
import type { Metadata } from 'next'
import { getProductionPage, getSiteWork, isPreview, peopleFlags } from '@/lib/site-content'
import { packagePrice, PRODUCTION_FORM_PATH, PRODUCTION_PATH } from '@/lib/production'
import { JsonLd } from '@/components/seo/JsonLd'
import { serviceSchema, breadcrumbSchema, faqSchema, BASE_URL } from '@/lib/schema'
import { DraftBridge } from '@/components/site/DraftBridge'
import { PlayerProvider, Viewfinder, ReelCard, Portfolio } from '@/components/production/ProdClient'
import { ProdIcon } from '@/components/production/ProdIcon'
import './production.css'

// Edited from the portal's website studio — always read the current version.
export const dynamic = 'force-dynamic'

/** Arabic counted noun: plural for 3–10, singular accusative from 11. */
const arCount = (n: number, few: string, many: string) => (n >= 3 && n <= 10 ? few : many)

export async function generateMetadata(): Promise<Metadata> {
  const p = await getProductionPage()
  if (!p) return {}
  const url = `${BASE_URL}${PRODUCTION_PATH}`
  return {
    title: p.seo.title || `${p.hero.title} ${p.hero.highlight}`,
    description: p.seo.description || p.hero.lead,
    alternates: { canonical: url },
    openGraph: { type: 'website', url, title: `${p.seo.title || 'قسم الإنتاج'} — هيمنة`, description: p.seo.description || p.hero.lead },
  }
}

export default async function ProductionPage() {
  const p = await getProductionPage()
  if (!p) notFound()
  const [preview, work] = await Promise.all([isPreview(), getSiteWork()])
  const cases = new Map(work.map(c => [c.slug, c]))
  // Defence in depth: never autoplay footage flagged as showing people, even if it slipped into the wall.
  const flags = await peopleFlags(p.wall.map(v => v.video))
  const wall = p.wall.filter(v => !flags[v.video])
  const faqs = p.faqs.filter(f => f.q.trim() && f.a.trim())
  const pfCats = (p.portfolio?.categories ?? []).filter(c => c.label && c.items.length).map(c => ({
    id: c.id, label: c.label,
    items: c.items.map(x => ({ video: x.video, poster: x.poster, title: x.title, client: x.client, href: x.workSlug && cases.has(x.workSlug) ? `/work/${x.workSlug}` : undefined })),
  }))
  const pfTotal = pfCats.reduce((n, c) => n + c.items.length, 0)
  const wa = p.contact.whatsapp ? `https://wa.me/${p.contact.whatsapp}?text=${encodeURIComponent('السلام عليكم، أود الاستفسار عن خدمات التصوير والإنتاج')}` : null

  const schemas = [
    serviceSchema({ slug: 'production', name: 'التصوير والإنتاج', promise: p.seo.description || p.hero.lead }),
    breadcrumbSchema([
      { name: 'الرئيسية', url: BASE_URL },
      { name: 'الخدمات', url: `${BASE_URL}/services` },
      { name: 'الإنتاج', url: `${BASE_URL}${PRODUCTION_PATH}` },
    ]),
    ...(faqs.length ? [faqSchema(faqs)] : []),
  ]

  return (
    <PlayerProvider>
      <div className="pd">
        {schemas.map((s, i) => <JsonLd key={i} data={s} />)}

        {/* ── Hero: the viewfinder ── */}
        <section className="pd-band pd-hero" id="pr-hero">
          <div className="pd-wrap pd-hero-grid">
            <div className="pd-hero-copy">
              <nav className="pd-crumbs" aria-label="مسار الصفحة">
                <Link href="/services">الخدمات</Link><span aria-hidden="true">›</span><span aria-current="page">الإنتاج</span>
              </nav>
              {p.hero.eyebrow && <p className="pd-eyebrow">{p.hero.eyebrow}</p>}
              <h1 className="pd-h1">{p.hero.title}{p.hero.highlight && <><br /><span className="text-gold-grad">{p.hero.highlight}</span></>}</h1>
              {p.hero.lead && <p className="pd-lead">{p.hero.lead}</p>}
              <div className="pd-actions">
                <Link href={PRODUCTION_FORM_PATH} className="pd-btn pd-btn-primary">{p.hero.ctaPrimary}</Link>
                <a href="#pr-packages" className="pd-btn pd-btn-ghost">{p.hero.ctaSecondary}</a>
              </div>
            </div>
            {(wall.length > 0 || p.showreel) && (
              <Viewfinder wall={wall.length ? wall : p.showreel ? [p.showreel] : []} showreel={p.showreel} label="شو ريل قسم الإنتاج" />
            )}
          </div>
        </section>

        {/* ── Services ── */}
        <section className="pd-sec" id="pr-services">
          <div className="pd-wrap">
            <h2 className="pd-h2">{p.services.title}</h2>
            <div className="pd-services">
              {p.services.items.filter(s => s.title).map(s => (
                <article key={s.title} className="pd-service">
                  <span className="pd-service-ico"><ProdIcon name={s.icon} /></span>
                  <h3>{s.title}</h3>
                  {s.text && <p>{s.text}</p>}
                </article>
              ))}
            </div>
            {p.identity.show && p.identity.title && (
              <Link href={p.identity.href} className="pd-identity" id="pr-identity">
                <span className="pd-chip">{p.identity.badge}</span>
                <strong>{p.identity.title}</strong>
                <span>{p.identity.text}</span>
                <em>{p.identity.linkLabel} ←</em>
              </Link>
            )}
          </div>
        </section>

        {/* ── Journey ── */}
        <section className="pd-sec pd-sec-alt" id="pr-journey">
          <div className="pd-wrap">
            <h2 className="pd-h2">{p.journey.title}</h2>
            {p.journey.lead && <p className="pd-sub">{p.journey.lead}</p>}
            <ol className="pd-phases">
              {p.journey.phases.map((ph, i) => (
                <li key={i} className="pd-phase">
                  <div className="pd-phase-head">
                    <span className="pd-phase-n">{(i + 1).toLocaleString('ar-SA')}</span>
                    <div><h3>{ph.title}</h3><p>{ph.subtitle}</p></div>
                  </div>
                  <ul>
                    {ph.steps.filter(s => s.title).map(s => <li key={s.title}><b>{s.title}</b>{s.text && <>: {s.text}</>}</li>)}
                  </ul>
                  {ph.outputs && <div className="pd-outputs"><span>المخرجات</span>{ph.outputs}</div>}
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* ── Reels ── */}
        {p.reels.items.length > 0 && (
          <section className="pd-sec" id="pr-reels">
            <div className="pd-wrap">
              <h2 className="pd-h2">{p.reels.title}</h2>
              {p.reels.lead && <p className="pd-sub">{p.reels.lead}</p>}
              <div className="pd-reels">
                {p.reels.items.map(r => (
                  <ReelCard key={r.video} v={{ video: r.video, poster: r.poster }} client={r.client} sector={r.sector}
                    href={r.workSlug && cases.has(r.workSlug) ? `/work/${r.workSlug}` : undefined} />
                ))}
              </div>
            </div>
          </section>
        )}

        {/* ── Portfolio «أعمال قسم التصوير» ── */}
        {pfCats.length > 0 && (
          <section className="pd-band pd-pf" id="pr-portfolio">
            <div className="pd-wrap">
              <div className="pd-pf-head">
                <div>
                  <h2 className="pd-h2">{p.portfolio.title}</h2>
                  {p.portfolio.lead && <p className="pd-sub">{p.portfolio.lead}</p>}
                </div>
                <p className="pd-pf-count"><b>{pfTotal.toLocaleString('ar-SA')}</b>{arCount(pfTotal, 'أعمال', 'عملاً')} في {pfCats.length.toLocaleString('ar-SA')} {arCount(pfCats.length, 'مجالات', 'مجالاً')}</p>
              </div>
              <Portfolio categories={pfCats} />
            </div>
          </section>
        )}

        {/* ── Quality ── */}
        <section className="pd-sec pd-sec-alt" id="pr-quality">
          <div className="pd-wrap">
            <h2 className="pd-h2">{p.quality.title}</h2>
            <div className="pd-quality">
              <div className="pd-card">
                <h3>مراحل التسليم</h3>
                <ol className="pd-stages">{p.quality.stages.filter(Boolean).map((s, i) => <li key={i}><span>{(i + 1).toLocaleString('ar-SA')}</span>{s}</li>)}</ol>
              </div>
              <div className="pd-card">
                <h3>ما نتحقق منه قبل التسليم</h3>
                <ul className="pd-checks">{p.quality.checks.filter(Boolean).map((c, i) => <li key={i}>{c}</li>)}</ul>
                {p.quality.equipment.trim() && <p className="pd-gear"><span>المعدات</span>{p.quality.equipment}</p>}
              </div>
            </div>
          </div>
        </section>

        {/* ── Packages ── */}
        <section className="pd-sec" id="pr-packages">
          <div className="pd-wrap">
            <h2 className="pd-h2">{p.packages.title}</h2>
            {p.packages.lead && <p className="pd-sub">{p.packages.lead}</p>}
            <div className="pd-packages">
              {p.packages.items.filter(x => !x.custom).map(x => {
                const price = packagePrice(x)
                return (
                  <article key={x.id} className="pd-pkg" data-featured={x.featured ? 'true' : undefined}>
                    {x.featured && x.badge && <span className="pd-pkg-badge">{x.badge}</span>}
                    <span className="pd-pkg-label">{x.label}</span>
                    <h3>{x.name}</h3>
                    <div className="pd-pkg-price">{price.prefix && <small>{price.prefix}</small>}<strong>{price.main}</strong></div>
                    <span className="pd-pkg-note">{x.priceNote}</span>
                    <ul>{x.features.filter(Boolean).map((f, i) => <li key={i}>{f}</li>)}</ul>
                    <Link href={`${PRODUCTION_FORM_PATH}?package=${x.id}`} className={`pd-btn ${x.featured ? 'pd-btn-primary' : 'pd-btn-line'}`}>{x.cta}</Link>
                  </article>
                )
              })}
            </div>
            {p.packages.items.filter(x => x.custom).map(x => (
              <article key={x.id} className="pd-pkg-custom">
                <div>
                  <span className="pd-pkg-label">{x.label}</span>
                  <h3>{x.name}</h3>
                  <div className="pd-pkg-price"><strong>{packagePrice(x).main}</strong></div>
                  <span className="pd-pkg-note">{x.priceNote}</span>
                </div>
                <ul>{x.features.filter(Boolean).map((f, i) => <li key={i}>{f}</li>)}</ul>
                <Link href={PRODUCTION_FORM_PATH} className="pd-btn pd-btn-primary">{x.cta}</Link>
              </article>
            ))}
            {p.packages.notes.filter(Boolean).length > 0 && (
              <ul className="pd-notes">{p.packages.notes.filter(Boolean).map((n, i) => <li key={i}>{n}</li>)}</ul>
            )}
          </div>
        </section>

        {/* ── Works ── */}
        {p.works.items.length > 0 && (
          <section className="pd-sec pd-sec-alt" id="pr-works">
            <div className="pd-wrap">
              <h2 className="pd-h2">{p.works.title}</h2>
              <div className="pd-works" data-count={Math.min(p.works.items.length, 3)}>
                {p.works.items.map((w, i) => {
                  const c = w.workSlug ? cases.get(w.workSlug) : undefined
                  const img = w.image || c?.media?.[0] || c?.spotlightVideo?.poster || c?.ambientReel?.poster
                  const body = (
                    <>
                      <div className="pd-work-img" style={{ background: c?.sectorColor }}>
                        {img && <img src={img} alt={c?.alts?.[img] ?? w.client} loading="lazy" style={{ objectPosition: c?.focal?.[img] }} />}
                        <span className="pd-chip">إنتاج</span>
                      </div>
                      <h3>{w.client}</h3>
                      <p>{w.kind}{w.result && <> · <b>{w.result}</b></>}</p>
                    </>
                  )
                  return c ? <Link key={i} href={`/work/${c.slug}`} className="pd-work">{body}</Link> : <article key={i} className="pd-work">{body}</article>
                })}
              </div>
            </div>
          </section>
        )}

        {/* ── FAQ ── */}
        {faqs.length > 0 && (
          <section className="pd-sec" id="pr-faq">
            <div className="pd-wrap pd-narrow">
              <h2 className="pd-h2">أسئلة شائعة عن الإنتاج</h2>
              <div className="pd-faq">
                {faqs.map((f, i) => (
                  <details key={i}>
                    <summary>{f.q}</summary>
                    <p>{f.a}</p>
                  </details>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* ── Closing ── */}
        <section className="pd-band pd-cta" id="pr-cta">
          <div className="pd-wrap">
            <h2>{p.cta.title}</h2>
            <div className="pd-actions" style={{ justifyContent: 'center' }}>
              <Link href={PRODUCTION_FORM_PATH} className="pd-btn pd-btn-primary">{p.cta.button}</Link>
              {wa && <a href={wa} target="_blank" rel="noreferrer" className="pd-btn pd-btn-ghost">واتساب القسم</a>}
            </div>
            {p.contact.email && <p className="pd-cta-mail"><a href={`mailto:${p.contact.email}`} dir="ltr">{p.contact.email}</a></p>}
          </div>
        </section>

        {preview && <DraftBridge />}
      </div>
    </PlayerProvider>
  )
}
