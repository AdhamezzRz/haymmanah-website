'use client'

/** Case studies / articles list: status filters, drag-to-reorder (= order on the site), create. */
import { useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Icon } from '../Icon'
import { Empty, RelTime, useToast } from '../ui'
import { sapi, thumb } from './client'
import { ScoreRing } from './Ring'
import { STATUS_META, type DocKind, type DocStatus } from '@/portal/studio/shared'
import type { DocSummary } from '@/portal/studio/summary'

const FILTERS: { key: 'all' | DocStatus | 'pending'; label: string }[] = [
  { key: 'all', label: 'الكل' },
  { key: 'live', label: 'منشورة' },
  { key: 'pending', label: 'تعديلات ومسودات' },
  { key: 'review', label: 'بانتظار المراجعة' },
  { key: 'scheduled', label: 'مجدولة' },
  { key: 'hidden', label: 'مخفية' },
]

export function StatusChip({ status, small }: { status: DocStatus; small?: boolean }) {
  const s = STATUS_META[status]
  return (
    <span className="pt-chip" title={s.hint} style={{ fontSize: small ? '0.72rem' : undefined, color: `color-mix(in srgb, ${s.color} 70%, var(--pt-text))`, borderColor: `color-mix(in srgb, ${s.color} 40%, transparent)`, background: `color-mix(in srgb, ${s.color} 10%, transparent)` }}>
      <span className="pt-dot" style={{ background: s.color }} />{s.label}
    </span>
  )
}

export function NewDocDialog({ kind, onClose }: { kind: DocKind; onClose: () => void }) {
  const router = useRouter()
  const toast = useToast()
  const [title, setTitle] = useState('')
  const [busy, setBusy] = useState(false)
  const create = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return
    setBusy(true)
    try {
      const r = await sapi<{ id: string }>('/docs', { method: 'POST', json: { kind, title } })
      router.push(`/portal/studio/edit/${r.id}`)
    } catch (err) { toast((err as Error).message, 'error'); setBusy(false) }
  }
  return (
    <div className="pt-cmd-scrim" style={{ alignItems: 'center', paddingTop: 0 }} onClick={onClose}>
      <form className="st-sheet" onSubmit={create} onClick={e => e.stopPropagation()} role="dialog" aria-modal="true">
        <h2><Icon name={kind === 'work' ? 'layers' : 'edit'} size={20} /> {kind === 'work' ? 'دراسة حالة جديدة' : 'مقال جديد'}</h2>
        <label className="pt-field pt-field-full">
          <span className="pt-label">{kind === 'work' ? 'اسم العميل' : 'عنوان المقال'}</span>
          <input className="pt-input st-title-input" autoFocus value={title} onChange={e => setTitle(e.target.value)} placeholder={kind === 'work' ? 'مثال: مطعم مائدة المراسيم' : 'مثال: كيف تختار وكالة تسويق في الرياض'} />
          <span className="pt-help">تبدأ مسودة لا يراها أحد — تكتب وتشاهد الصفحة الحقيقية بجانبك، ثم تنشر.</span>
        </label>
        <div className="st-sheet-foot">
          <button type="button" className="pt-btn" onClick={onClose}>إلغاء</button>
          <button type="submit" className="pt-btn pt-btn-primary" disabled={!title.trim() || busy}>{busy ? '…' : 'ابدأ الكتابة'}</button>
        </div>
      </form>
    </div>
  )
}

export function DocList({ kind, initial, staff }: { kind: DocKind; initial: DocSummary[]; staff: boolean }) {
  const toast = useToast()
  const [rows, setRows] = useState(initial)
  const [filter, setFilter] = useState<(typeof FILTERS)[number]['key']>('all')
  const [q, setQ] = useState('')
  const [creating, setCreating] = useState(false)
  const drag = useRef<string | null>(null)
  const [over, setOver] = useState<string | null>(null)
  const counts = useMemo(() => {
    const c: Record<string, number> = { all: rows.length, pending: 0 }
    for (const r of rows) { c[r.status] = (c[r.status] ?? 0) + 1; if (r.status === 'draft' || r.status === 'changes') c.pending++ }
    return c
  }, [rows])
  const liveOrder = rows.filter(r => r.livePath).map(r => r.id)
  const list = rows.filter(r =>
    (filter === 'all' || (filter === 'pending' ? r.status === 'draft' || r.status === 'changes' : r.status === filter)) &&
    (!q.trim() || `${r.title} ${r.sub}`.toLowerCase().includes(q.trim().toLowerCase())))
  const canDrag = staff && filter === 'all' && !q.trim()

  const drop = async (targetId: string) => {
    const from = drag.current
    drag.current = null; setOver(null)
    if (!from || from === targetId) return
    const next = [...rows]
    const i = next.findIndex(r => r.id === from), j = next.findIndex(r => r.id === targetId)
    const [x] = next.splice(i, 1)
    next.splice(j, 0, x)
    setRows(next)
    try { await sapi('/docs', { method: 'POST', json: { op: 'reorder', ids: next.map(r => r.id) } }); toast('تم تحديث الترتيب على الموقع', 'success') }
    catch (e) { toast((e as Error).message, 'error'); setRows(rows) }
  }

  const isWork = kind === 'work'
  return (
    <div>
      <div className="pt-page-head">
        <div>
          <div className="pt-eyebrow"><Link href="/portal/studio">استوديو الموقع</Link></div>
          <h1 className="pt-h1">{isWork ? 'دراسات الحالة' : 'المقالات'}</h1>
          <p className="pt-lead">{isWork
            ? 'كل مشروع في صفحة «أعمالنا». الترتيب هنا هو ترتيبها على الموقع — وأول ثلاث منشورة تظهر في الصفحة الرئيسية.'
            : 'مقالات المدونة. الأول في القائمة يظهر كمقال مميز أعلى صفحة المقالات.'}</p>
        </div>
        <button type="button" className="pt-btn pt-btn-primary" onClick={() => setCreating(true)}><Icon name="plus" /> {isWork ? 'دراسة حالة جديدة' : 'مقال جديد'}</button>
      </div>

      <div className="st-filters">
        <div className="pt-filter-row">
          {FILTERS.filter(f => f.key === 'all' || counts[f.key]).map(f => (
            <button key={f.key} type="button" className="pt-filter-pill" aria-pressed={filter === f.key} onClick={() => setFilter(f.key)}>
              {f.label} <span className="pt-dim">{(counts[f.key] ?? 0).toLocaleString('ar-SA')}</span>
            </button>
          ))}
        </div>
        <label className="st-search"><Icon name="search" size={16} /><input className="pt-input" value={q} onChange={e => setQ(e.target.value)} placeholder="بحث…" /></label>
      </div>

      {list.length === 0 ? <Empty icon={isWork ? 'layers' : 'edit'} title="لا شيء هنا" hint={rows.length ? 'غيّر الفلتر' : 'ابدأ أول واحدة من الزر أعلاه'} /> : (
        <ol className="st-docs" data-kind={kind}>
          {list.map(r => {
            const homeRank = isWork ? liveOrder.indexOf(r.id) : -1
            return (
              <li key={r.id} className="st-doc" data-over={over === r.id ? 'true' : undefined}
                draggable={canDrag}
                onDragStart={e => { drag.current = r.id; e.dataTransfer.effectAllowed = 'move' }}
                onDragOver={e => { if (canDrag && drag.current) { e.preventDefault(); setOver(r.id) } }}
                onDragLeave={() => setOver(o => (o === r.id ? null : o))}
                onDrop={e => { e.preventDefault(); void drop(r.id) }}>
                {canDrag && <span className="st-doc-grip" aria-hidden="true"><Icon name="grip" size={16} /></span>}
                {isWork && (
                  <span className="st-doc-cover" style={{ background: r.coverColor ?? r.color ?? 'var(--pt-sunken)' }}>
                    {r.cover && <img src={thumb(r.cover, 256)} alt="" loading="lazy" style={{ objectPosition: r.coverFocal ? `${r.coverFocal.x}% ${r.coverFocal.y}%` : undefined }} />}
                  </span>
                )}
                <Link href={`/portal/studio/edit/${r.id}`} className="st-doc-main">
                  <strong dir="auto">{r.title}</strong>
                  <span className="pt-dim">{r.sub}{r.words ? ` · ${r.words.toLocaleString('ar-SA')} كلمة` : ''}</span>
                </Link>
                <span className="st-doc-badges">
                  {homeRank >= 0 && homeRank < 3 && <span className="st-homebadge" title="تظهر في الصفحة الرئيسية"><Icon name="star" size={12} /> الرئيسية</span>}
                  {!isWork && liveOrder[0] === r.id && <span className="st-homebadge"><Icon name="star" size={12} /> المميز</span>}
                  <StatusChip status={r.status} small />
                  {r.scheduledAt && <span className="pt-dim st-when"><Icon name="clock" size={12} /> {new Date(r.scheduledAt).toLocaleString('ar-SA', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}</span>}
                </span>
                <span className="st-doc-score" title={`الجاهزية ${r.score}٪${r.errors ? ` · ${r.errors} يمنع النشر` : ''}`}><ScoreRing score={r.score} size={34} /></span>
                <span className="st-doc-when pt-dim">{r.editedBy ? `${r.editedBy} · ` : ''}<RelTime at={r.editedAt} /></span>
                <span className="st-doc-actions">
                  {r.livePath && <a className="pt-btn pt-btn-ghost pt-btn-icon pt-btn-sm" href={r.livePath} target="_blank" rel="noreferrer" title="فتح على الموقع" aria-label="فتح على الموقع"><Icon name="globe" size={16} /></a>}
                  <Link className="pt-btn pt-btn-sm" href={`/portal/studio/edit/${r.id}`}><Icon name="edit" size={14} /> تحرير</Link>
                </span>
              </li>
            )
          })}
        </ol>
      )}
      {creating && <NewDocDialog kind={kind} onClose={() => setCreating(false)} />}
    </div>
  )
}
