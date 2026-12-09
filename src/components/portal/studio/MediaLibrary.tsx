'use client'

/**
 * Media library: the one place every photo and video on himna.sa lives.
 * Drop files anywhere on the page; they are optimised in the browser, sent
 * in chunks, and appear in the grid with their colour placeholder at once.
 * The same grid powers the picker the editors open (`MediaPicker`).
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { Icon } from '../Icon'
import { Drawer, Empty, Spinner, useConfirm, useToast, RelTime } from '../ui'
import { useRecords } from '../data'
import { ACCEPT, uploadFile, enrichFromElement, type Progress } from './upload'
import { useMedia, addMedia, patchMedia, removeLocal, sapi, thumb, focalCss, type LibItem } from './client'
import { fmtBytes, fmtDuration, type MediaItem } from '@/portal/studio/shared'

/* ── Upload queue (shared by the page and the picker) ─────────────── */

interface Job { key: string; name: string; size: number; p: Progress; item?: MediaItem }

export function useUploader(onDone?: (item: MediaItem) => void) {
  const [jobs, setJobs] = useState<Job[]>([])
  const toast = useToast()
  const start = useCallback(async (files: File[], extra: { people?: boolean; client?: string; production?: string } = {}) => {
    const accepted = files.filter(f => /^(image|video)\//.test(f.type))
    if (accepted.length < files.length) toast('بعض الملفات ليست صوراً أو فيديو وتم تجاهلها', 'error')
    const batch = accepted.map(f => ({ key: `${f.name}-${f.size}-${Math.random()}`, name: f.name, size: f.size, p: { phase: 'prepare' as const, pct: 0 } }))
    setJobs(j => [...batch, ...j])
    // Two at a time: fast on good connections, gentle on phones.
    let next = 0
    const worker = async () => {
      while (next < accepted.length) {
        const i = next++
        const f = accepted[i], key = batch[i].key
        try {
          const item = await uploadFile(f, extra, p => setJobs(js => js.map(j => (j.key === key ? { ...j, p } : j))))
          addMedia(item)
          setJobs(js => js.map(j => (j.key === key ? { ...j, item } : j)))
          onDone?.(item)
        } catch (e) {
          setJobs(js => js.map(j => (j.key === key ? { ...j, p: { phase: 'error', pct: 0, error: (e as Error).message } } : j)))
        }
      }
    }
    await Promise.all([worker(), worker()])
  }, [onDone, toast])
  const clear = useCallback(() => setJobs(js => js.filter(j => j.p.phase !== 'done' && j.p.phase !== 'error')), [])
  return { jobs, start, clear }
}

export function UploadTray({ jobs, onClear }: { jobs: Job[]; onClear: () => void }) {
  if (!jobs.length) return null
  const busy = jobs.some(j => j.p.phase !== 'done' && j.p.phase !== 'error')
  const totalSaved = jobs.filter(j => j.p.phase === 'done').reduce((n, j) => n + j.size * (j.p.saved ?? 0), 0)
  return (
    <div className="st-tray" role="status" aria-live="polite">
      <div className="st-tray-head">
        <strong>{busy ? 'جارٍ الرفع…' : 'اكتمل الرفع'}</strong>
        {totalSaved > 50_000 && <span className="st-saved">وفّر الضغط {fmtBytes(totalSaved)}</span>}
        {!busy && <button type="button" className="pt-btn pt-btn-ghost pt-btn-sm" onClick={onClear}>إخفاء</button>}
      </div>
      <ul>
        {jobs.slice(0, 8).map(j => (
          <li key={j.key} data-phase={j.p.phase}>
            <span className="st-tray-name" dir="auto">{j.name}</span>
            <span className="st-tray-state">
              {j.p.phase === 'prepare' && 'ضغط وتجهيز…'}
              {j.p.phase === 'upload' && `${Math.round(j.p.pct * 100).toLocaleString('ar-SA')}٪`}
              {j.p.phase === 'finish' && 'لمسات أخيرة…'}
              {j.p.phase === 'done' && (j.p.saved && j.p.saved > 0.05 ? `تم · أصغر بـ ${Math.round(j.p.saved * 100).toLocaleString('ar-SA')}٪` : 'تم')}
              {j.p.phase === 'error' && (j.p.error ?? 'تعذّر')}
            </span>
            <span className="st-tray-bar"><i style={{ width: `${j.p.phase === 'done' ? 100 : j.p.phase === 'prepare' ? 6 : Math.round(j.p.pct * 100)}%` }} /></span>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Whole-element drop target. */
export function useDrop(onFiles: (f: File[]) => void) {
  const [over, setOver] = useState(false)
  const depth = useRef(0)
  const props = {
    onDragEnter: (e: React.DragEvent) => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); depth.current++; setOver(true) } },
    onDragOver: (e: React.DragEvent) => { if (e.dataTransfer.types.includes('Files')) e.preventDefault() },
    onDragLeave: () => { depth.current = Math.max(0, depth.current - 1); if (!depth.current) setOver(false) },
    onDrop: (e: React.DragEvent) => {
      if (!e.dataTransfer.files.length) return
      e.preventDefault(); depth.current = 0; setOver(false)
      onFiles([...e.dataTransfer.files])
    },
  }
  return { over, props }
}

/* ── Tile ─────────────────────────────────────────────────────────── */

const enriched = new Set<string>()

export function MediaTile({ m, selected, disabledReason, onClick, compact }: { m: LibItem; selected?: number; disabledReason?: string | null; onClick: () => void; compact?: boolean }) {
  const [hover, setHover] = useState(false)
  const still = m.kind === 'video' ? m.poster : m.src
  const ratio = m.w && m.h ? Math.min(1.6, Math.max(0.6, m.h / m.w)) : m.kind === 'video' ? 1.4 : 1
  const onLoad = async (e: React.SyntheticEvent<HTMLImageElement>) => {
    if (m.w || enriched.has(m.id) || m.kind !== 'image') return
    enriched.add(m.id)
    // The thumbnail is a resized copy, so measure the original for the real size.
    const full = new Image()
    full.src = m.src
    await full.decode().catch(() => null)
    const meta = await enrichFromElement(full.naturalWidth ? full : e.currentTarget)
    if (meta) void patchMedia(m.id, meta).catch(() => {})
  }
  return (
    <button
      type="button"
      className="st-tile"
      data-selected={selected ? 'true' : undefined}
      aria-disabled={disabledReason ? 'true' : undefined}
      title={disabledReason ?? m.alt ?? m.name}
      onClick={onClick}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      style={{ background: m.color ?? 'var(--pt-sunken)', aspectRatio: compact ? '1' : `1 / ${ratio}` }}
    >
      {m.lqip && <img className="st-tile-lqip" src={m.lqip} alt="" aria-hidden="true" />}
      {still
        ? <img className="st-tile-img" src={thumb(still, 384)} alt={m.alt ?? ''} loading="lazy" decoding="async" onLoad={onLoad} style={{ objectPosition: focalCss(m) }} />
        : <span className="st-tile-ph"><Icon name="film" size={28} /></span>}
      {m.kind === 'video' && hover && !disabledReason && <video className="st-tile-img" src={m.src} muted autoPlay loop playsInline preload="none" />}
      <span className="st-tile-badges">
        {m.kind === 'video' && <span className="st-badge"><Icon name="play" size={11} />{fmtDuration(m.duration)}</span>}
        {m.kind === 'video' && m.people && <span className="st-badge st-badge-warn" title="يظهر فيه أشخاص — يُعرض بزر تشغيل مع الصوت"><Icon name="user" size={11} /></span>}
        {m.kind === 'image' && !m.alt && <span className="st-badge st-badge-dim" title="بلا وصف">بلا وصف</span>}
      </span>
      {!!m.usage?.length && <span className="st-tile-used" title={m.usage.map(u => `${u.title} · ${u.where}`).join('\n')}>مستخدم ×{m.usage.length.toLocaleString('ar-SA')}</span>}
      {selected ? <span className="st-tile-check">{selected > 0 ? selected.toLocaleString('ar-SA') : <Icon name="check" size={14} />}</span> : null}
      {disabledReason && <span className="st-tile-block">{disabledReason}</span>}
    </button>
  )
}

/* ── Filters + grid ───────────────────────────────────────────────── */

type KindFilter = 'all' | 'image' | 'video'

function useFiltered(items: LibItem[] | null, f: { kind: KindFilter; q: string; noAlt: boolean; unused: boolean; client: string }) {
  return useMemo(() => {
    const q = f.q.trim().toLowerCase()
    return (items ?? []).filter(m =>
      (f.kind === 'all' || m.kind === f.kind) &&
      (!f.noAlt || (m.kind === 'image' && !m.alt)) &&
      (!f.unused || !m.usage?.length) &&
      (!f.client || m.client === f.client) &&
      (!q || `${m.name} ${m.alt ?? ''} ${m.caption ?? ''} ${(m.tags ?? []).join(' ')}`.toLowerCase().includes(q)),
    )
  }, [items, f.kind, f.q, f.noAlt, f.unused, f.client])
}

function Filters({ f, set, counts, clients }: { f: { kind: KindFilter; q: string; noAlt: boolean; unused: boolean; client: string }; set: (p: Partial<typeof f>) => void; counts: { image: number; video: number; noAlt: number }; clients: { id: string; name: string }[] }) {
  return (
    <div className="st-filters">
      <div className="pt-seg" role="group" aria-label="النوع">
        <button type="button" aria-pressed={f.kind === 'all'} onClick={() => set({ kind: 'all' })}>الكل</button>
        <button type="button" aria-pressed={f.kind === 'image'} onClick={() => set({ kind: 'image' })}><Icon name="image" size={15} /> صور <span className="pt-dim">{counts.image.toLocaleString('ar-SA')}</span></button>
        <button type="button" aria-pressed={f.kind === 'video'} onClick={() => set({ kind: 'video' })}><Icon name="film" size={15} /> فيديو <span className="pt-dim">{counts.video.toLocaleString('ar-SA')}</span></button>
      </div>
      <button type="button" className="pt-filter-pill" aria-pressed={f.noAlt} onClick={() => set({ noAlt: !f.noAlt })}>بلا وصف <span className="pt-dim">{counts.noAlt.toLocaleString('ar-SA')}</span></button>
      <button type="button" className="pt-filter-pill" aria-pressed={f.unused} onClick={() => set({ unused: !f.unused })}>غير مستخدمة</button>
      {clients.length > 0 && (
        <select className="pt-select st-filter-select" value={f.client} onChange={e => set({ client: e.target.value })} aria-label="العميل">
          <option value="">كل العملاء</option>
          {clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      )}
      <label className="st-search">
        <Icon name="search" size={16} />
        <input className="pt-input" value={f.q} onChange={e => set({ q: e.target.value })} placeholder="ابحث بالاسم أو الوصف أو الوسم" />
      </label>
    </div>
  )
}

/* ── Focal point + details drawer ─────────────────────────────────── */

function FocalPicker({ m }: { m: LibItem }) {
  const [pt, setPt] = useState(m.focal ?? { x: 50, y: 50 })
  useEffect(() => setPt(m.focal ?? { x: 50, y: 50 }), [m.id, m.focal])
  const set = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    const x = Math.min(100, Math.max(0, ((e.clientX - r.left) / r.width) * 100))
    const y = Math.min(100, Math.max(0, ((e.clientY - r.top) / r.height) * 100))
    setPt({ x, y })
    return { x, y }
  }
  const still = m.kind === 'video' ? m.poster : m.src
  if (!still) return null
  return (
    <div className="st-focal">
      <div
        className="st-focal-stage"
        onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); set(e) }}
        onPointerMove={e => { if (e.buttons) set(e) }}
        onPointerUp={e => { const p = set(e); void patchMedia(m.id, { focal: p }) }}
        role="slider"
        aria-label="نقطة التركيز"
        aria-valuetext={`${Math.round(pt.x)}٪ أفقياً، ${Math.round(pt.y)}٪ رأسياً`}
        tabIndex={0}
        onKeyDown={e => {
          const d = { ArrowLeft: [-2, 0], ArrowRight: [2, 0], ArrowUp: [0, -2], ArrowDown: [0, 2] }[e.key]
          if (!d) return
          e.preventDefault()
          const p = { x: Math.min(100, Math.max(0, pt.x + d[0])), y: Math.min(100, Math.max(0, pt.y + d[1])) }
          setPt(p); void patchMedia(m.id, { focal: p })
        }}
      >
        <img src={thumb(still, 828)} alt="" draggable={false} />
        <span className="st-focal-dot" style={{ left: `${pt.x}%`, top: `${pt.y}%` }} />
      </div>
      <div className="st-focal-crops" aria-label="كيف ستُقص في الموقع">
        {[['16 / 9', 'بانر'], ['4 / 5', 'المعرض'], ['1 / 1', 'مربع']].map(([r, label]) => (
          <figure key={r}>
            <div style={{ aspectRatio: r, backgroundImage: `url(${thumb(still, 384)})`, backgroundPosition: `${pt.x}% ${pt.y}%` }} />
            <figcaption>{label}</figcaption>
          </figure>
        ))}
      </div>
      <p className="pt-help">اضغط على أهم جزء في الصورة (وجه، منتج، شعار) — الموقع يقص حوله في كل المقاسات.</p>
    </div>
  )
}

export function MediaDrawer({ m, onClose, canDelete }: { m: LibItem; onClose: () => void; canDelete: boolean }) {
  const toast = useToast()
  const { confirm, confirmNode } = useConfirm()
  const clients = useRecords('clients').rows
  const productions = useRecords('productions').rows
  const [alt, setAlt] = useState(m.alt ?? '')
  const [caption, setCaption] = useState(m.caption ?? '')
  const [tags, setTags] = useState((m.tags ?? []).join('، '))
  useEffect(() => { setAlt(m.alt ?? ''); setCaption(m.caption ?? ''); setTags((m.tags ?? []).join('، ')) }, [m.id]) // eslint-disable-line react-hooks/exhaustive-deps
  const save = (patch: Partial<MediaItem>) => patchMedia(m.id, patch).catch(e => toast((e as Error).message, 'error'))
  const url = typeof window !== 'undefined' ? `${window.location.origin}${m.src}` : m.src
  const del = async () => {
    if (!(await confirm(`حذف «${m.name}» نهائياً؟ لا يمكن التراجع.`))) return
    try {
      await sapi(`/media/${m.id}`, { method: 'DELETE' })
      removeLocal(m.id); toast('حُذف الملف'); onClose()
    } catch (e) { toast((e as Error).message, 'error') }
  }
  return (
    <Drawer title={<span dir="auto">{m.name}</span>} onClose={onClose} wide footer={
      <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', width: '100%' }}>
        <button type="button" className="pt-btn" onClick={() => { void navigator.clipboard.writeText(url); toast('نُسخ الرابط') }}><Icon name="copy" /> نسخ الرابط</button>
        <a className="pt-btn" href={m.src} target="_blank" rel="noreferrer"><Icon name="external" /> فتح الأصل</a>
        <span style={{ flex: 1 }} />
        {canDelete && m.source !== 'site' && <button type="button" className="pt-btn pt-btn-danger" onClick={del}><Icon name="trash" /> حذف</button>}
      </div>
    }>
      {confirmNode}
      <div className="st-detail">
        <div className="st-detail-media">
          {m.kind === 'video'
            ? <video src={m.src} poster={m.poster} controls playsInline preload="metadata" style={{ background: m.color }} />
            : <FocalPicker m={m} />}
          {m.kind === 'video' && m.poster && <FocalPicker m={m} />}
        </div>
        <div className="st-detail-form">
          <label className="pt-field pt-field-full">
            <span className="pt-label">وصف الصورة (Alt)</span>
            <textarea className="pt-input pt-textarea" rows={2} value={alt} onChange={e => setAlt(e.target.value)} onBlur={() => alt !== (m.alt ?? '') && save({ alt })} placeholder="مثال: طبق مشويات مطعم روزا على طاولة خشبية في الحديقة" />
            <span className="pt-help">اكتبه كأنك تصف الصورة لشخص لا يراها — يفيد قوقل والمكفوفين.</span>
          </label>
          {m.kind === 'video' && (
            <label className="st-people">
              <span className="pt-switch"><input type="checkbox" checked={!!m.people} onChange={e => save({ people: e.target.checked })} /></span>
              <span>
                <strong>يظهر فيه شخص يمكن التعرف عليه</strong>
                <span className="pt-help" style={{ display: 'block' }}>حسب سياستنا: يُعرض بزر تشغيل مع الصوت، ولا يُستخدم كفيديو خلفية صامت.</span>
              </span>
            </label>
          )}
          <div className="pt-form-grid">
            <label className="pt-field pt-field-half">
              <span className="pt-label">العميل</span>
              <select className="pt-select" value={m.client ?? ''} onChange={e => save({ client: e.target.value })}>
                <option value="">—</option>
                {(clients ?? []).map(c => <option key={c.id} value={c.id}>{String(c.name ?? '')}</option>)}
              </select>
            </label>
            <label className="pt-field pt-field-half">
              <span className="pt-label">جلسة الإنتاج</span>
              <select className="pt-select" value={m.production ?? ''} onChange={e => save({ production: e.target.value })}>
                <option value="">—</option>
                {(productions ?? []).map(c => <option key={c.id} value={c.id}>{String(c.title ?? '')}</option>)}
              </select>
            </label>
          </div>
          <label className="pt-field pt-field-full">
            <span className="pt-label">تعليق (اختياري)</span>
            <input className="pt-input" value={caption} onChange={e => setCaption(e.target.value)} onBlur={() => caption !== (m.caption ?? '') && save({ caption })} />
          </label>
          <label className="pt-field pt-field-full">
            <span className="pt-label">وسوم</span>
            <input className="pt-input" value={tags} onChange={e => setTags(e.target.value)} onBlur={() => save({ tags: tags.split(/[،,]/).map(t => t.trim()).filter(Boolean) })} placeholder="مثال: أطباق، حديقة، رمضان" />
          </label>
          <dl className="st-facts">
            <div><dt>المقاس</dt><dd dir="ltr">{m.w && m.h ? `${m.w}×${m.h}` : '—'}</dd></div>
            <div><dt>الحجم</dt><dd>{fmtBytes(m.bytes)}{m.origBytes && m.bytes && m.origBytes > m.bytes ? <span className="st-saved"> · كان {fmtBytes(m.origBytes)}</span> : null}</dd></div>
            {m.kind === 'video' && <div><dt>المدة</dt><dd>{fmtDuration(m.duration)}</dd></div>}
            <div><dt>اللون الغالب</dt><dd><span className="pt-swatch" style={{ background: m.color ?? 'transparent', width: 16, height: 16, display: 'inline-block', borderRadius: 4, verticalAlign: 'middle', border: '1px solid var(--pt-line)' }} /> <span dir="ltr">{m.color ?? '—'}</span></dd></div>
            <div><dt>المصدر</dt><dd>{m.source === 'site' ? 'من الموقع الأصلي' : <>رفعه {m.uploadedBy ?? '—'} · <RelTime at={m.createdAt} /></>}</dd></div>
          </dl>
          <div>
            <div className="pt-label" style={{ marginBottom: '0.4rem' }}>أين يُستخدم</div>
            {m.usage?.length
              ? <ul className="st-usage">{m.usage.map((u, i) => <li key={i}><Link href={`/portal/studio/edit/${u.docId}`}>{u.title}</Link> <span className="pt-dim">· {u.where}</span></li>)}</ul>
              : <p className="pt-dim" style={{ margin: 0, fontSize: '0.88rem' }}>غير مستخدم بعد في أي صفحة.</p>}
          </div>
        </div>
      </div>
    </Drawer>
  )
}

/* ── Library page ─────────────────────────────────────────────────── */

export function MediaLibrary({ canDelete }: { canDelete: boolean }) {
  const { items, bytes } = useMedia()
  const clientsLookup = useRecords('clients').rows
  const [f, setF] = useState({ kind: 'all' as KindFilter, q: '', noAlt: false, unused: false, client: '' })
  const [open, setOpen] = useState<string | null>(null)
  const { jobs, start, clear } = useUploader()
  const input = useRef<HTMLInputElement>(null)
  const { over, props } = useDrop(files => void start(files))
  const list = useFiltered(items, f)
  const counts = useMemo(() => ({
    image: (items ?? []).filter(m => m.kind === 'image').length,
    video: (items ?? []).filter(m => m.kind === 'video').length,
    noAlt: (items ?? []).filter(m => m.kind === 'image' && !m.alt).length,
  }), [items])
  const saved = (items ?? []).reduce((n, m) => n + (m.origBytes && m.bytes && m.origBytes > m.bytes ? m.origBytes - m.bytes : 0), 0)
  const clients = (clientsLookup ?? []).filter(c => (items ?? []).some(m => m.client === c.id)).map(c => ({ id: c.id, name: String(c.name ?? '') }))
  const current = open ? (items ?? []).find(m => m.id === open) : undefined

  return (
    <div className="st-lib" {...props}>
      <div className="pt-page-head">
        <div>
          <div className="pt-eyebrow"><Link href="/portal/studio">استوديو الموقع</Link></div>
          <h1 className="pt-h1">مكتبة الوسائط</h1>
          <p className="pt-lead">كل صورة وفيديو على himna.sa في مكان واحد. اسحب الملفات إلى هنا — نضغطها قبل الرفع ونحفظ ألوانها ونقطة التركيز لكل صورة.</p>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <button type="button" className="pt-btn pt-btn-primary" onClick={() => input.current?.click()}><Icon name="upload" /> رفع ملفات</button>
          <input ref={input} type="file" accept={ACCEPT} multiple hidden onChange={e => { void start([...(e.target.files ?? [])]); e.target.value = '' }} />
        </div>
      </div>

      <div className="st-lib-stats">
        <div><strong>{counts.image.toLocaleString('ar-SA')}</strong><span>صورة</span></div>
        <div><strong>{counts.video.toLocaleString('ar-SA')}</strong><span>فيديو</span></div>
        <div><strong>{fmtBytes(bytes)}</strong><span>مساحة المرفوعات</span></div>
        <div><strong>{fmtBytes(saved)}</strong><span>وفّرها الضغط التلقائي</span></div>
      </div>

      <Filters f={f} set={p => setF(s => ({ ...s, ...p }))} counts={counts} clients={clients} />

      {items === null ? <div style={{ padding: '4rem', display: 'grid', placeItems: 'center' }}><Spinner size={26} /></div>
        : list.length === 0 ? <Empty icon="image" title={items.length ? 'لا شيء يطابق البحث' : 'المكتبة فارغة'} hint={items.length ? 'غيّر الفلاتر أو امسح البحث' : 'اسحب صوراً أو فيديوهات إلى هذه الصفحة'} />
        : (
          <div className="st-grid">
            {list.map(m => <MediaTile key={m.id} m={m} onClick={() => setOpen(m.id)} />)}
          </div>
        )}

      {over && <div className="st-drop"><div><Icon name="upload" size={40} /><strong>أفلت الملفات للرفع</strong><span>صور JPG/PNG/WebP أو فيديو MP4/MOV — تُضغط تلقائياً</span></div></div>}
      <UploadTray jobs={jobs} onClear={clear} />
      {current && <MediaDrawer m={current} onClose={() => setOpen(null)} canDelete={canDelete} />}
    </div>
  )
}

/* ── Picker (used by the editors) ─────────────────────────────────── */

export function MediaPicker({ kind, multiple, title, onPick, onClose, disabled, initial }: {
  kind?: 'image' | 'video'
  multiple?: boolean
  title: string
  onPick: (items: LibItem[]) => void
  onClose: () => void
  /** Return a reason to block an item (e.g. people in a muted slot). */
  disabled?: (m: LibItem) => string | null
  initial?: string[]
}) {
  const { items } = useMedia()
  const [f, setF] = useState({ kind: (kind ?? 'all') as KindFilter, q: '', noAlt: false, unused: false, client: '' })
  const [sel, setSel] = useState<string[]>([])
  const [details, setDetails] = useState<string | null>(null)
  const input = useRef<HTMLInputElement>(null)
  const pending = useRef<string[]>([])
  const { jobs, start, clear } = useUploader(useCallback((item: MediaItem) => {
    if (kind && item.kind !== kind) return
    pending.current.push(item.id)
    setSel(s => (multiple ? [...s, item.id] : [item.id]))
  }, [kind, multiple]))
  const { over, props } = useDrop(files => void start(files))
  const list = useFiltered(items, f).filter(m => !initial?.includes(m.src) || multiple)
  const counts = { image: 0, video: 0, noAlt: 0 }
  const toggle = (m: LibItem) => {
    if (disabled?.(m)) return
    setSel(s => (s.includes(m.id) ? s.filter(x => x !== m.id) : multiple ? [...s, m.id] : [m.id]))
  }
  const chosen = sel.map(id => (items ?? []).find(m => m.id === id)).filter(Boolean) as LibItem[]
  const current = details ? (items ?? []).find(m => m.id === details) : undefined
  return (
    <div className="pt-cmd-scrim st-picker-scrim" onClick={onClose}>
      <div className="st-picker" role="dialog" aria-modal="true" aria-label={title} onClick={e => e.stopPropagation()} {...props}>
        <div className="st-picker-head">
          <h2>{title}</h2>
          <button type="button" className="pt-btn pt-btn-sm" onClick={() => input.current?.click()}><Icon name="upload" size={15} /> رفع جديد</button>
          <input ref={input} type="file" accept={kind === 'video' ? 'video/mp4,video/quicktime,video/webm' : kind === 'image' ? 'image/*' : ACCEPT} multiple={multiple} hidden onChange={e => { void start([...(e.target.files ?? [])]); e.target.value = '' }} />
          <button type="button" className="pt-btn pt-btn-ghost pt-btn-icon" onClick={onClose} aria-label="إغلاق"><Icon name="close" /></button>
        </div>
        {!kind && <Filters f={f} set={p => setF(s => ({ ...s, ...p }))} counts={counts} clients={[]} />}
        {kind && (
          <div className="st-filters">
            <label className="st-search"><Icon name="search" size={16} /><input className="pt-input" value={f.q} onChange={e => setF(s => ({ ...s, q: e.target.value }))} placeholder="ابحث…" autoFocus /></label>
          </div>
        )}
        <div className="st-picker-body">
          {items === null ? <div style={{ padding: '4rem', display: 'grid', placeItems: 'center' }}><Spinner size={26} /></div>
            : list.length === 0 ? <Empty icon="image" title="لا توجد ملفات" hint="ارفع من الزر أعلاه أو اسحب الملفات هنا" />
            : <div className="st-grid st-grid-sm">{list.map(m => {
                const i = sel.indexOf(m.id)
                return <MediaTile key={m.id} m={m} selected={i >= 0 ? (multiple ? i + 1 : -1) : 0} disabledReason={disabled?.(m) ?? null} onClick={() => toggle(m)} compact />
              })}</div>}
        </div>
        <div className="st-picker-foot">
          {chosen.length === 1 && <button type="button" className="pt-btn pt-btn-ghost pt-btn-sm" onClick={() => setDetails(chosen[0].id)}><Icon name="focus" size={15} /> الوصف ونقطة التركيز</button>}
          <span className="pt-dim" style={{ fontSize: '0.85rem' }}>{chosen.length ? `${chosen.length.toLocaleString('ar-SA')} محدد` : multiple ? 'اختر ملفاً أو أكثر — الترتيب حسب ترتيب الاختيار' : 'اختر ملفاً'}</span>
          <span style={{ flex: 1 }} />
          <button type="button" className="pt-btn" onClick={onClose}>إلغاء</button>
          <button type="button" className="pt-btn pt-btn-primary" disabled={!chosen.length} onClick={() => onPick(chosen)}>اختيار</button>
        </div>
        {over && <div className="st-drop"><div><Icon name="upload" size={34} /><strong>أفلت للرفع</strong></div></div>}
        <UploadTray jobs={jobs} onClear={clear} />
      </div>
      {current && <div onClick={e => e.stopPropagation()}><MediaDrawer m={current} onClose={() => setDetails(null)} canDelete={false} /></div>}
    </div>
  )
}
