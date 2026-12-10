'use client'

/**
 * Studio home: the live website at a glance. A miniature of himna.sa built
 * from the real published covers and titles, what needs attention, what's
 * about to go out, and where production stands.
 */
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Icon } from '../Icon'
import { RelTime } from '../ui'
import { thumb } from './client'
import { ScoreRing } from './Ring'
import { StatusChip, NewDocDialog } from './DocList'
import { fmtBytes, type DocKind } from '@/portal/studio/shared'
import type { DocSummary } from '@/portal/studio/summary'
import type { Activity } from '@/portal/store'
import { PRODUCTION_STAGES } from '@/portal/modules'

interface Props {
  user: { name: string; staff: boolean }
  docs: DocSummary[]
  media: { images: number; videos: number; bytes: number }
  issues: { key: string; level: 'error' | 'warn'; text: string; href: string; count?: number }[]
  productions: { id: string; title: string; status: string; shootDate: string | null; type: string }[]
  activity: Activity[]
  inquiries: { total: number; fresh: number; late: number }
}

function Countdown({ at }: { at: string }) {
  const [now, setNow] = useState<number | null>(null)
  useEffect(() => {
    setNow(Date.now())
    const t = setInterval(() => setNow(Date.now()), 30_000)
    return () => clearInterval(t)
  }, [])
  if (now === null) return null
  const ms = Date.parse(at) - now
  if (ms <= 0) return <span>الآن</span>
  const d = Math.floor(ms / 864e5), h = Math.floor((ms % 864e5) / 36e5), m = Math.floor((ms % 36e5) / 6e4)
  const parts = [d ? `${d.toLocaleString('ar-SA')} يوم` : '', h ? `${h.toLocaleString('ar-SA')} س` : '', !d ? `${m.toLocaleString('ar-SA')} د` : ''].filter(Boolean)
  return <span>بعد {parts.join(' ')}</span>
}

function MiniSite({ docs }: { docs: DocSummary[] }) {
  const work = docs.filter(d => d.kind === 'work' && d.livePath)
  const posts = docs.filter(d => d.kind === 'insight' && d.livePath)
  const pending = docs.filter(d => !d.livePath && d.status !== 'hidden')
  const cover = (d: DocSummary, w: 128 | 256 = 256) => (
    <span className="st-mini-cover" style={{ background: d.coverColor ?? d.color ?? '#1d2f7a' }}>
      {d.cover && <img src={thumb(d.cover, w)} alt="" loading="lazy" style={{ objectPosition: d.coverFocal ? `${d.coverFocal.x}% ${d.coverFocal.y}%` : undefined }} />}
    </span>
  )
  return (
    <div className="st-mini" aria-label="خريطة الموقع الحيّة">
      <div className="st-mini-chrome">
        <span className="st-dots"><i /><i /><i /></span>
        <span className="st-url" dir="ltr">himna.sa</span>
        <a href="/api/studio/preview?path=/" target="_blank" rel="noreferrer" className="st-mini-draft" title="تصفّح الموقع بالمسودات">معاينة المسودات <Icon name="external" size={12} /></a>
      </div>
      <div className="st-mini-pages">
        <Link href="/portal/studio/work" className="st-mini-page">
          <span className="st-mini-label">الرئيسية</span>
          <span className="st-mini-hero"><span>هيمنة</span><i /></span>
          <span className="st-mini-row3">{work.slice(0, 3).map(d => <span key={d.id}>{cover(d, 128)}</span>)}</span>
          <span className="st-mini-cap">أول ٣ دراسات تظهر هنا</span>
        </Link>
        <Link href="/portal/studio/work" className="st-mini-page st-mini-wide">
          <span className="st-mini-label">أعمالنا <b>{work.length.toLocaleString('ar-SA')}</b></span>
          <span className="st-mini-grid">
            {work.slice(0, 11).map(d => <span key={d.id} title={d.title}>{cover(d, 128)}</span>)}
            {pending.filter(d => d.kind === 'work').slice(0, 2).map(d => <span key={d.id} className="st-mini-ghost" title={`مسودة: ${d.title}`}><Icon name="edit" size={12} /></span>)}
            {work.length > 11 && <span className="st-mini-more">+{(work.length - 11).toLocaleString('ar-SA')}</span>}
          </span>
        </Link>
        <Link href="/portal/studio/insights" className="st-mini-page">
          <span className="st-mini-label">المقالات <b>{posts.length.toLocaleString('ar-SA')}</b></span>
          <span className="st-mini-list">
            {posts.slice(0, 5).map((d, i) => <span key={d.id} data-first={i === 0 ? 'true' : undefined}><i style={{ width: `${Math.max(40, 100 - i * 9)}%` }} /><em dir="auto">{d.title}</em></span>)}
          </span>
        </Link>
      </div>
    </div>
  )
}

export function StudioHome({ user, docs, media, issues, productions, activity, inquiries }: Props) {
  const [creating, setCreating] = useState<DocKind | null>(null)
  const pages = docs.filter(d => d.kind === 'page')
  const live = docs.filter(d => d.livePath)
  const queue = docs.filter(d => d.scheduledAt).sort((a, b) => a.scheduledAt!.localeCompare(b.scheduledAt!))
  const review = docs.filter(d => d.status === 'review')
  const drafts = docs.filter(d => d.status === 'draft' || d.status === 'changes').sort((a, b) => b.editedAt.localeCompare(a.editedAt)).slice(0, 5)
  const avgSeo = (() => {
    const p = docs.filter(d => d.kind === 'insight' && d.livePath)
    return p.length ? Math.round(p.reduce((n, d) => n + d.score, 0) / p.length) : 0
  })()
  const byStage = PRODUCTION_STAGES.map(s => ({ ...s, n: productions.filter(p => p.status === s.value).length }))
  const activeProd = productions.filter(p => !['delivered', 'onsite'].includes(p.status)).length
  const upcoming = productions.filter(p => p.shootDate && Date.parse(p.shootDate) > Date.now() - 864e5 && !['delivered', 'onsite'].includes(p.status)).sort((a, b) => a.shootDate!.localeCompare(b.shootDate!)).slice(0, 4)
  const deliveredNotOnSite = productions.filter(p => p.status === 'delivered').length

  return (
    <div className="st-home">
      <section className="st-hero">
        <div className="st-hero-copy">
          <div className="st-onair"><span /> himna.sa على الهواء</div>
          <h1>استوديو الموقع</h1>
          <p>اكتب، ارفع، رتّب — وشاهد الصفحة الحقيقية تتغير أمامك قبل أن يراها أي زائر. كل ما تنشره هنا يظهر على الموقع فوراً، بلا مبرمج وبلا رفع ملفات.</p>
          <div className="st-hero-actions">
            <button type="button" className="pt-btn pt-btn-primary" onClick={() => setCreating('work')}><Icon name="layers" /> دراسة حالة</button>
            <button type="button" className="pt-btn" onClick={() => setCreating('insight')}><Icon name="edit" /> مقال</button>
            <Link className="pt-btn" href="/portal/studio/media"><Icon name="upload" /> رفع صور وفيديو</Link>
          </div>
        </div>
        <dl className="st-hero-stats">
          <div><dt>دراسات حالة منشورة</dt><dd>{live.filter(d => d.kind === 'work').length.toLocaleString('ar-SA')}</dd></div>
          <div><dt>مقالات منشورة</dt><dd>{live.filter(d => d.kind === 'insight').length.toLocaleString('ar-SA')}</dd></div>
          <div><dt>صور · فيديو</dt><dd>{media.images.toLocaleString('ar-SA')} · {media.videos.toLocaleString('ar-SA')}</dd></div>
          <div><dt>متوسط سيو المقالات</dt><dd className="st-hero-ring">{avgSeo ? <ScoreRing score={avgSeo} size={44} /> : '—'}</dd></div>
        </dl>
      </section>

      <MiniSite docs={docs} />

      {pages.length > 0 && (
        <section className="pt-card st-pages">
          <div className="pt-card-head">
            <h2 className="pt-card-title"><Icon name="globe" size={18} /> صفحات الموقع</h2>
            <Link href="/portal/inquiries" className="pt-btn pt-btn-sm"><Icon name="mail" size={14} /> طلبات الموقع{inquiries.fresh ? <b className="st-pill-new">{inquiries.fresh.toLocaleString('ar-SA')} جديد</b> : null}</Link>
          </div>
          <ul className="st-page-list">
            {pages.map(d => (
              <li key={d.id}>
                <Link href={`/portal/studio/edit/${d.id}`} className="st-page-row">
                  <span className="st-page-ico"><Icon name="camera" size={20} /></span>
                  <span className="st-page-main">
                    <strong>{d.title}</strong>
                    <span className="pt-dim" dir="ltr">himna.sa/services/production</span>
                  </span>
                  <StatusChip status={d.status} small />
                  <ScoreRing score={d.score} size={34} />
                  <span className="pt-btn pt-btn-sm">تحرير <Icon name="chevronLeft" size={14} /></span>
                </Link>
                <p className="st-page-sub">الواجهة، الخدمات، رحلة الإنتاج، الباقات والأسعار، الأعمال، الأسئلة الشائعة، وخيارات استمارة الباقة المخصصة.{inquiries.total ? ` وصلت منها ${inquiries.total.toLocaleString('ar-SA')} طلبات حتى الآن${inquiries.late ? ` — ${inquiries.late.toLocaleString('ar-SA')} عرض مكتوب متأخر` : ''}.` : ''}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="st-home-cols">
        <section className="pt-card">
          <div className="pt-card-head"><h2 className="pt-card-title"><Icon name="alert" size={18} /> تحتاج انتباهك</h2></div>
          {issues.length === 0
            ? <p className="st-allgood"><Icon name="check" size={18} /> الموقع بصحة ممتازة — لا شيء يحتاج تدخلاً.</p>
            : <ul className="st-issues">{issues.map(i => (
                <li key={i.key} data-level={i.level}><Link href={i.href}><span className="st-issue-dot" />{i.text}{i.count ? <b>{i.count.toLocaleString('ar-SA')}</b> : null}<Icon name="chevronLeft" size={15} /></Link></li>
              ))}</ul>}
        </section>

        <section className="pt-card">
          <div className="pt-card-head"><h2 className="pt-card-title"><Icon name="clock" size={18} /> قائمة النشر</h2></div>
          <ul className="st-queue">
            {review.map(d => (
              <li key={d.id}><Link href={`/portal/studio/edit/${d.id}`}><StatusChip status="review" small /><strong dir="auto">{d.title}</strong><span className="pt-dim">{d.review?.by}{user.staff ? ' · راجعها' : ''}</span></Link></li>
            ))}
            {queue.map(d => (
              <li key={d.id}><Link href={`/portal/studio/edit/${d.id}`}><StatusChip status="scheduled" small /><strong dir="auto">{d.title}</strong><span className="st-count-down"><Countdown at={d.scheduledAt!} /></span></Link></li>
            ))}
            {drafts.map(d => (
              <li key={d.id}><Link href={`/portal/studio/edit/${d.id}`}><StatusChip status={d.status} small /><strong dir="auto">{d.title}</strong><span className="pt-dim">{d.editedBy} · <RelTime at={d.editedAt} /></span></Link></li>
            ))}
            {!review.length && !queue.length && !drafts.length && <li className="pt-dim st-queue-empty">لا مسودات ولا مواعيد — كل شيء منشور.</li>}
          </ul>
        </section>
      </div>

      <section className="pt-card st-prod">
        <div className="pt-card-head">
          <h2 className="pt-card-title"><Icon name="camera" size={18} /> الإنتاج الإعلامي</h2>
          <Link href="/portal/productions" className="pt-btn pt-btn-sm">لوحة الإنتاج <Icon name="chevronLeft" size={14} /></Link>
        </div>
        <div className="pt-card-pad">
          {productions.length === 0 ? (
            <p className="pt-dim" style={{ margin: 0 }}>سجّل جلسات التصوير والمونتاج في «الإنتاج الإعلامي» — تراها هنا من الفكرة حتى النشر في موقعنا.</p>
          ) : (
            <>
              <div className="st-pipe" role="img" aria-label="توزيع جلسات الإنتاج على المراحل">
                {byStage.filter(s => s.n).map(s => <span key={s.value} style={{ flex: s.n, background: s.color }} title={`${s.label}: ${s.n}`} />)}
              </div>
              <ul className="st-pipe-legend">
                {byStage.filter(s => s.n).map(s => <li key={s.value}><i style={{ background: s.color }} />{s.label} <b>{s.n.toLocaleString('ar-SA')}</b></li>)}
              </ul>
              <div className="st-prod-row">
                <div><strong>{activeProd.toLocaleString('ar-SA')}</strong><span>جلسة جارية</span></div>
                <div><strong>{deliveredNotOnSite.toLocaleString('ar-SA')}</strong><span>سُلّمت ولم تُعرض في موقعنا بعد</span></div>
                <ul className="st-shoots">
                  {upcoming.map(p => <li key={p.id}><Link href={`/portal/productions/${p.id}`}><Icon name="calendar" size={14} /> {new Date(p.shootDate!).toLocaleString('ar-SA', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })} — {p.title}</Link></li>)}
                  {!upcoming.length && <li className="pt-dim">لا تصوير مجدول قريباً</li>}
                </ul>
              </div>
            </>
          )}
        </div>
      </section>

      {activity.length > 0 && (
        <section className="pt-card">
          <div className="pt-card-head"><h2 className="pt-card-title"><Icon name="activity" size={18} /> آخر ما حدث</h2></div>
          <ul className="st-feed">
            {activity.map(a => (
              <li key={a.id}><span className="st-feed-dot" data-action={a.action} /><span><b>{a.userName}</b> {a.summary ?? ''} — <span dir="auto">{a.recordTitle}</span></span><span className="pt-dim"><RelTime at={a.at} /></span></li>
            ))}
          </ul>
        </section>
      )}

      {creating && <NewDocDialog kind={creating} onClose={() => setCreating(null)} />}
    </div>
  )
}
