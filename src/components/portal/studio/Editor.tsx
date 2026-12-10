'use client'

/**
 * Document editor: form on one side, the real website on the other.
 *
 * Every keystroke is autosaved to the draft (debounced, serialised, with an
 * optimistic lock against a teammate editing the same page) and the preview
 * frame — the actual himna.sa page rendered in draft mode — refreshes in
 * place. Publishing copies the draft to the live site, or schedules it.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Icon } from '../Icon'
import { Drawer, RelTime, useToast, useConfirm } from '../ui'
import { sapi, StudioError, useMedia } from './client'
import { WorkForm, InsightForm } from './Forms'
import { PageForm } from './PageForm'
import { ScoreRing } from './Ring'
import { checkDoc, type Check, type Report } from '@/portal/studio/seo'
import { STATUS_META, docPath, docTitle, type DocStatus, type DocKind, type SiteDoc, type WorkData, type InsightData, type PageData, type DocData } from '@/portal/studio/shared'

export interface EditorView {
  doc: SiteDoc
  status: DocStatus
  changes: string[]
  revisions: { id: string; at: string; by: string; note: string; title: string }[]
}

type Save = 'idle' | 'saving' | 'saved' | 'error' | 'conflict'

/* ── Live preview ─────────────────────────────────────────────────── */

const DEVICES = { desktop: { w: 1366, icon: 'desktop', label: 'كمبيوتر' }, tablet: { w: 834, icon: 'tablet', label: 'تابلت' }, mobile: { w: 390, icon: 'mobile', label: 'جوال' } } as const
type Device = keyof typeof DEVICES

function LivePreview({ docId, path, device, pingRef, scrollRef }: { docId: string; path: string; device: Device; pingRef: React.MutableRefObject<(path: string) => void>; scrollRef?: React.MutableRefObject<(id: string) => void> }) {
  const box = useRef<HTMLDivElement>(null)
  const frame = useRef<HTMLIFrameElement>(null)
  const [size, setSize] = useState({ w: 800, h: 600 })
  const [loading, setLoading] = useState(true)
  const src = useMemo(() => `/api/studio/preview?id=${docId}`, [docId])
  useEffect(() => {
    const el = box.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width, h: e.contentRect.height }))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  useEffect(() => {
    pingRef.current = (p: string) => {
      const w = frame.current?.contentWindow
      if (!w) return
      try {
        if (w.location.pathname !== p) w.postMessage({ type: 'hm-studio-goto', path: p }, window.location.origin)
        else w.postMessage({ type: 'hm-studio-refresh' }, window.location.origin)
      } catch { /* cross-origin while loading */ }
    }
  }, [pingRef])
  useEffect(() => {
    if (!scrollRef) return
    scrollRef.current = (id: string) => {
      try { frame.current?.contentWindow?.postMessage({ type: 'hm-studio-scroll', id }, window.location.origin) } catch { /* loading */ }
    }
  }, [scrollRef])
  const dw = DEVICES[device].w
  const scale = Math.min(1, (size.w - (device === 'desktop' ? 0 : 32)) / dw)
  return (
    <div className="st-preview" ref={box} data-device={device}>
      <div className="st-preview-frame" style={{ width: dw * scale, height: device === 'desktop' ? size.h : Math.min(size.h - 24, 844 * scale) }}>
        <div className="st-preview-bar">
          <span className="st-dots"><i /><i /><i /></span>
          <span className="st-url" dir="ltr">himna.sa{path}</span>
          <a href={path} target="_blank" rel="noreferrer" title="فتح المعاينة في تبويب" aria-label="فتح المعاينة في تبويب"><Icon name="external" size={14} /></a>
        </div>
        <iframe
          ref={frame}
          src={src}
          title="معاينة حيّة للصفحة"
          onLoad={() => setLoading(false)}
          style={{ width: dw, height: (device === 'desktop' ? size.h - 34 : Math.min(size.h - 24, 844 * scale) - 34) / scale, transform: `scale(${scale})` }}
        />
        {loading && <div className="st-preview-loading"><span className="st-orbit" /><span>نجهّز المعاينة…</span></div>}
      </div>
    </div>
  )
}

/* ── Readiness panel ──────────────────────────────────────────────── */


function Checks({ report, kind }: { report: Report; kind: DocKind }) {
  const [open, setOpen] = useState(true)
  const order = { error: 0, warn: 1, ok: 2 }
  const list = [...report.checks].sort((a, b) => order[a.level] - order[b.level])
  const jump = (c: Check) => {
    const el = document.getElementById(`f-${c.field}`) ?? document.querySelector(`[data-field="${c.field}"]`)
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    ;(el?.querySelector('input,textarea,select') as HTMLElement | null)?.focus({ preventScroll: true })
  }
  const warn = report.checks.filter(c => c.level === 'warn').length
  return (
    <div className="st-checks" data-open={open}>
      <button type="button" className="st-checks-head" onClick={() => setOpen(o => !o)} aria-expanded={open}>
        <ScoreRing score={report.score} />
        <span>
          <strong>{kind === 'insight' ? 'جاهزية المقال لقوقل' : kind === 'page' ? 'جاهزية الصفحة' : 'جاهزية الدراسة للنشر'}</strong>
          <small>{report.errors.length ? `${report.errors.length.toLocaleString('ar-SA')} يمنع النشر · ` : ''}{warn ? `${warn.toLocaleString('ar-SA')} تحسين مقترح` : 'ممتازة — جاهزة'}</small>
        </span>
        <Icon name="chevronDown" size={16} style={{ transform: open ? 'rotate(180deg)' : undefined, marginInlineStart: 'auto' }} />
      </button>
      {open && (
        <ul>
          {list.map(c => (
            <li key={c.key} data-level={c.level}>
              <button type="button" onClick={() => jump(c)}>
                <span className="st-check-ico">{c.level === 'ok' ? <Icon name="check" size={13} /> : c.level === 'warn' ? '!' : <Icon name="close" size={12} />}</span>
                <span><span>{c.label}</span>{c.hint && c.level !== 'ok' && <small>{c.hint}</small>}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/* ── Publish sheet + ceremony ─────────────────────────────────────── */

function PublishSheet({ title, changes, report, onClose, onPublish, onSchedule, isLive }: { title: string; changes: string[]; report: Report; isLive: boolean; onClose: () => void; onPublish: () => Promise<void>; onSchedule: (at: string) => Promise<void> }) {
  const [mode, setMode] = useState<'now' | 'later'>('now')
  const [at, setAt] = useState(() => {
    const d = new Date(Date.now() + 24 * 3600e3); d.setHours(19, 0, 0, 0)
    return new Date(d.getTime() - d.getTimezoneOffset() * 60e3).toISOString().slice(0, 16)
  })
  const [busy, setBusy] = useState(false)
  const blocked = report.errors.length > 0
  const go = async () => {
    setBusy(true)
    try { if (mode === 'now') await onPublish(); else await onSchedule(new Date(at).toISOString()) } finally { setBusy(false) }
  }
  return (
    <div className="pt-cmd-scrim" style={{ alignItems: 'center', paddingTop: 0 }} onClick={onClose}>
      <div className="st-sheet" role="dialog" aria-modal="true" aria-label="نشر" onClick={e => e.stopPropagation()}>
        <h2><Icon name="rocket" size={20} /> {isLive ? 'نشر التعديلات' : 'النشر على himna.sa'}</h2>
        <p className="pt-dim">«{title}»</p>
        {changes.length > 0 && (
          <div className="st-sheet-block">
            <div className="pt-label">ما الذي سيتغير للزوار</div>
            <div className="st-chips">{changes.map(c => <span key={c} className="pt-tag">{c}</span>)}</div>
          </div>
        )}
        {blocked ? (
          <div className="st-sheet-block st-sheet-err">
            <div className="pt-label">أصلح هذه أولاً</div>
            <ul>{report.errors.map(e => <li key={e.key}>{e.label}{e.hint ? ` — ${e.hint}` : ''}</li>)}</ul>
          </div>
        ) : (
          <>
            <div className="pt-seg" role="group" aria-label="متى">
              <button type="button" aria-pressed={mode === 'now'} onClick={() => setMode('now')}><Icon name="live" size={15} /> الآن</button>
              <button type="button" aria-pressed={mode === 'later'} onClick={() => setMode('later')}><Icon name="clock" size={15} /> في موعد</button>
            </div>
            {mode === 'later' && (
              <label className="pt-field pt-field-full" style={{ marginTop: '0.75rem' }}>
                <span className="pt-label">موعد الظهور</span>
                <input className="pt-input" type="datetime-local" dir="ltr" value={at} onChange={e => setAt(e.target.value)} />
                <span className="pt-help">تظهر تلقائياً في الموعد بالضبط — حتى لو لم يفتح أحد النظام.</span>
              </label>
            )}
            {report.score < 70 && <p className="st-sheet-note"><Icon name="alert" size={15} /> الجاهزية {report.score.toLocaleString('ar-SA')}٪ — يمكنك النشر، لكن التحسينات المقترحة سترفع ظهورها.</p>}
          </>
        )}
        <div className="st-sheet-foot">
          <button type="button" className="pt-btn" onClick={onClose}>إلغاء</button>
          <button type="button" className="pt-btn pt-btn-primary" disabled={blocked || busy} onClick={go}>
            {busy ? '…' : mode === 'now' ? (isLive ? 'انشر التعديلات' : 'انشر الآن') : 'جدولة'}
          </button>
        </div>
      </div>
    </div>
  )
}

function Ceremony({ path, kind, title, firstTime, onClose }: { path: string; kind: DocKind; title: string; firstTime: boolean; onClose: () => void }) {
  const toast = useToast()
  const url = `${typeof window !== 'undefined' ? window.location.origin : ''}${path}`
  const [stamp] = useState(() => Date.now())
  const places = kind === 'page'
    ? ['صفحة قسم الإنتاج', 'الباقات والأسعار', 'استمارة الباقة المخصصة', 'خريطة الموقع لقوقل', 'بطاقة المشاركة في واتساب وإكس']
    : kind === 'work'
    ? ['صفحة «أعمالنا» وفلاترها', 'الصفحة الرئيسية حسب ترتيبك', 'بحث الموقع ⌘K', 'خريطة الموقع لقوقل', 'بطاقة المشاركة في واتساب وإكس']
    : ['صفحة «المقالات»', 'بحث الموقع ⌘K', 'خريطة الموقع لقوقل', 'الأسئلة الشائعة لنتائج قوقل', 'بطاقة المشاركة في واتساب وإكس']
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [onClose])
  return (
    <div className="st-cere" role="dialog" aria-modal="true" aria-label="نُشرت" onClick={onClose}>
      <div className="st-cere-card" onClick={e => e.stopPropagation()}>
        <svg className="st-cere-mark" viewBox="0 0 120 120" aria-hidden="true">
          <g fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round">
            <rect x="26" y="26" width="68" height="68" />
            <rect x="26" y="26" width="68" height="68" transform="rotate(45 60 60)" />
            <circle cx="60" cy="60" r="16" />
          </g>
        </svg>
        <div className="st-cere-pulse"><span /> على الهواء</div>
        <h2>{firstTime ? 'نُشرت على himna.sa' : 'التعديلات صارت مباشرة'}</h2>
        <p className="st-cere-title">{title}</p>
        <img className="st-cere-og" src={`${path}/opengraph-image?v=${stamp}`} alt="بطاقة المشاركة" />
        <div className="st-cere-url" dir="ltr">{url.replace(/^https?:\/\//, '')}</div>
        <div className="st-cere-actions">
          <a className="pt-btn pt-btn-primary" href={path} target="_blank" rel="noreferrer"><Icon name="external" /> افتح الصفحة</a>
          <button type="button" className="pt-btn" onClick={() => { void navigator.clipboard.writeText(url); toast('نُسخ الرابط', 'success') }}><Icon name="copy" /> نسخ الرابط</button>
          <a className="pt-btn" href={`https://wa.me/?text=${encodeURIComponent(`${title}\n${url}`)}`} target="_blank" rel="noreferrer"><Icon name="whatsapp" /> مشاركة</a>
        </div>
        <div className="st-cere-places">
          <span>يظهر الآن في</span>
          <ul>{places.map((p, i) => <li key={p} style={{ animationDelay: `${0.9 + i * 0.12}s` }}><Icon name="check" size={13} /> {p}</li>)}</ul>
        </div>
        <button type="button" className="pt-btn pt-btn-ghost" onClick={onClose}>متابعة التحرير</button>
      </div>
    </div>
  )
}

/* ── Editor ───────────────────────────────────────────────────────── */

export function Editor({ initial, staff, topics }: { initial: EditorView; staff: boolean; topics: string[] }) {
  const router = useRouter()
  const toast = useToast()
  const { confirm, confirmNode } = useConfirm()
  const { bySrc } = useMedia()
  const [view, setView] = useState(initial)
  const [draft, setDraft] = useState<DocData>(initial.doc.draft)
  const [save, setSave] = useState<Save>('idle')
  const [device, setDevice] = useState<Device>('desktop')
  const [showPreview, setShowPreview] = useState(true)
  const [sheet, setSheet] = useState(false)
  const [history, setHistory] = useState(false)
  const [menu, setMenu] = useState(false)
  const [ceremony, setCeremony] = useState<{ path: string; firstTime: boolean } | null>(null)
  const doc = view.doc
  const kind = doc.kind
  const draftRef = useRef(draft)
  const base = useRef(doc.editedAt ?? doc.updatedAt)
  const dirty = useRef(false)
  const inflight = useRef<Promise<void> | null>(null)
  const again = useRef(false)
  const ping = useRef<(path: string) => void>(() => {})
  const scrollTo = useRef<(id: string) => void>(() => {})

  const report = useMemo(() => checkDoc(kind, draft, bySrc), [draft, kind, bySrc])
  const back = kind === 'work' ? '/portal/studio/work' : kind === 'insight' ? '/portal/studio/insights' : '/portal/studio'
  const path = docPath(kind, draft.slug || doc.slug)

  const flush = useCallback(async (): Promise<void> => {
    if (inflight.current) { again.current = true; return inflight.current }
    if (!dirty.current) return
    dirty.current = false
    setSave('saving')
    const sent = draftRef.current
    inflight.current = (async () => {
      try {
        const r = await sapi<{ editedAt: string; status: DocStatus; changes: string[] }>(`/docs/${doc.id}`, { method: 'PATCH', json: { draft: sent, base: base.current } })
        base.current = r.editedAt
        setView(v => ({ ...v, status: r.status, changes: r.changes, doc: { ...v.doc, draft: sent, editedAt: r.editedAt } }))
        setSave(dirty.current ? 'saving' : 'saved')
        ping.current(docPath(kind, sent.slug || doc.slug))
      } catch (e) {
        dirty.current = true
        setSave(e instanceof StudioError && e.status === 409 ? 'conflict' : 'error')
        if (e instanceof StudioError && e.status === 409) toast(e.message, 'error')
      } finally {
        inflight.current = null
        if (again.current) { again.current = false; void flush() }
      }
    })()
    return inflight.current
  }, [doc.id, doc.slug, kind, toast])

  useEffect(() => {
    if (!dirty.current) return
    const t = setTimeout(() => void flush(), 650)
    return () => clearTimeout(t)
  }, [draft, flush])

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (dirty.current || inflight.current) { e.preventDefault(); e.returnValue = '' } }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [])

  const set = useCallback((patch: Partial<DocData>) => {
    setDraft(d => {
      const next = { ...d, ...patch } as DocData
      draftRef.current = next
      return next
    })
    dirty.current = true
    setSave('saving')
  }, [])

  const act = async (action: string, extra: Record<string, unknown> = {}) => {
    await flush()
    try {
      const r = await sapi<EditorView & { path?: string; firstTime?: boolean; id?: string }>(`/docs/${doc.id}`, { method: 'POST', json: { action, ...extra } })
      if (r.id && action === 'duplicate') { router.push(`/portal/studio/edit/${r.id}`); return r }
      setView({ doc: r.doc, status: r.status, changes: r.changes, revisions: r.revisions })
      if (['restore', 'discard'].includes(action)) { setDraft(r.doc.draft); draftRef.current = r.doc.draft; base.current = r.doc.editedAt ?? r.doc.updatedAt; ping.current(docPath(kind, r.doc.draft.slug)) }
      return r
    } catch (e) {
      toast((e as Error).message, 'error')
      throw e
    }
  }

  const publish = async () => {
    const r = await act('publish')
    setSheet(false)
    setCeremony({ path: r.path ?? path, firstTime: !!r.firstTime })
    router.refresh()
  }
  const schedule = async (at: string) => {
    await act('schedule', { at })
    setSheet(false)
    toast('جُدولت — ستظهر تلقائياً في موعدها', 'success')
  }

  const title = docTitle(kind, draft)
  const st = STATUS_META[view.status]
  const isLive = !!doc.live && !doc.hidden
  const canPublish = view.status !== 'live' && view.status !== 'hidden'

  return (
    <div className="st-editor" data-preview={showPreview}>
      {confirmNode}
      <header className="st-ed-bar">
        <Link href={back} className="pt-btn pt-btn-ghost pt-btn-icon" aria-label="رجوع"><Icon name="chevronRight" /></Link>
        <div className="st-ed-title">
          <strong dir="auto">{title}</strong>
          <span className="st-ed-meta">
            <span className="pt-chip" style={{ color: `color-mix(in srgb, ${st.color} 70%, var(--pt-text))`, borderColor: `color-mix(in srgb, ${st.color} 40%, transparent)`, background: `color-mix(in srgb, ${st.color} 10%, transparent)` }} title={st.hint}>
              <span className="pt-dot" style={{ background: st.color }} />{st.label}
            </span>
            <span className="st-save" data-state={save}>
              {save === 'saving' && 'يحفظ…'}
              {save === 'saved' && <><Icon name="check" size={13} /> حُفظت المسودة</>}
              {save === 'error' && <button type="button" onClick={() => { dirty.current = true; void flush() }}>تعذّر الحفظ — إعادة المحاولة</button>}
              {save === 'conflict' && 'تعارض مع زميل — حدّث الصفحة'}
              {save === 'idle' && (doc.editedBy ? <>آخر تعديل: {doc.editedBy} · <RelTime at={doc.editedAt ?? doc.updatedAt} /></> : null)}
            </span>
          </span>
        </div>
        <div className="st-ed-actions">
          {showPreview && (
            <div className="pt-seg st-devices" role="group" aria-label="حجم المعاينة">
              {(Object.keys(DEVICES) as Device[]).map(k => (
                <button key={k} type="button" aria-pressed={device === k} onClick={() => setDevice(k)} title={DEVICES[k].label} aria-label={DEVICES[k].label}><Icon name={DEVICES[k].icon} size={16} /></button>
              ))}
            </div>
          )}
          <button type="button" className="pt-btn pt-btn-ghost pt-btn-icon" aria-pressed={showPreview} onClick={() => setShowPreview(s => !s)} title={showPreview ? 'إخفاء المعاينة' : 'إظهار المعاينة'} aria-label="المعاينة"><Icon name={showPreview ? 'eyeOff' : 'eye'} /></button>
          <button type="button" className="pt-btn pt-btn-ghost pt-btn-icon" onClick={() => setHistory(true)} title="السجل والنسخ السابقة" aria-label="السجل"><Icon name="history" /></button>
          <div className="st-menu-wrap">
            <button type="button" className="pt-btn pt-btn-ghost pt-btn-icon" onClick={() => setMenu(m => !m)} aria-expanded={menu} aria-label="المزيد"><Icon name="menu" /></button>
            {menu && (
              <div className="st-menu" onClick={() => setMenu(false)}>
                <a href={`/api/studio/preview?id=${doc.id}`} target="_blank" rel="noreferrer"><Icon name="eye" size={16} /> معاينة في تبويب جديد</a>
                {isLive && <a href={docPath(kind, doc.slug)} target="_blank" rel="noreferrer"><Icon name="globe" size={16} /> فتح النسخة المنشورة</a>}
                {kind !== 'page' && <button type="button" onClick={() => void act('duplicate')}><Icon name="copy" size={16} /> إنشاء نسخة</button>}
                {doc.live && view.status !== 'live' && <button type="button" onClick={async () => { if (await confirm('التراجع عن كل التعديلات غير المنشورة والرجوع للنسخة المنشورة؟ (تُحفظ نسختك الحالية في السجل)')) void act('discard') }}><Icon name="replay" size={16} /> التراجع عن التعديلات</button>}
                {staff && isLive && <button type="button" onClick={async () => { if (await confirm('سحبها من الموقع؟ ستختفي للزوار فوراً، ويمكنك إعادتها لاحقاً.')) void act('unpublish') }}><Icon name="eyeOff" size={16} /> سحب من الموقع</button>}
                {staff && doc.hidden && <button type="button" onClick={() => void act('unhide')}><Icon name="eye" size={16} /> إعادة إظهارها</button>}
                {staff && kind !== 'page' && <button type="button" className="st-menu-danger" onClick={async () => {
                  if (!(await confirm(doc.live ? 'حذف هذه الصفحة نهائياً من الموقع ومن النظام؟ سيصبح رابطها غير موجود.' : 'حذف هذه المسودة نهائياً؟'))) return
                  try { await sapi(`/docs/${doc.id}`, { method: 'DELETE' }); router.push(back) } catch (e) { toast((e as Error).message, 'error') }
                }}><Icon name="trash" size={16} /> حذف</button>}
              </div>
            )}
          </div>
          {staff ? (
            <button type="button" className="pt-btn pt-btn-primary st-publish" disabled={!canPublish && view.status !== 'hidden'} onClick={() => (view.status === 'hidden' ? void act('unhide') : setSheet(true))}>
              <Icon name={view.status === 'live' ? 'check' : 'rocket'} size={17} />
              {view.status === 'live' ? 'منشورة' : view.status === 'hidden' ? 'إعادة إظهار' : view.status === 'scheduled' ? 'نشر الآن' : doc.live ? 'نشر التعديلات' : 'نشر'}
            </button>
          ) : view.status === 'review' ? (
            <button type="button" className="pt-btn" onClick={() => void act('cancel-review')}>سحب طلب المراجعة</button>
          ) : (
            <button type="button" className="pt-btn pt-btn-primary st-publish" disabled={view.status === 'live'} onClick={() => void act('review').then(() => toast('أُرسلت للمشرفين للمراجعة', 'success'))}>
              <Icon name="send" size={16} /> أرسل للمراجعة
            </button>
          )}
        </div>
      </header>

      {(doc.scheduled || doc.reviewRequested || doc.hidden) && (
        <div className="st-ed-banner" data-kind={doc.scheduled ? 'scheduled' : doc.hidden ? 'hidden' : 'review'}>
          {doc.scheduled && <><Icon name="clock" size={16} /> مجدولة للظهور {new Date(doc.scheduled.at).toLocaleString('ar-SA', { weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' })} — بالنسخة كما كانت لحظة الجدولة.{staff && <button type="button" onClick={() => void act('unschedule')}>إلغاء الجدولة</button>}</>}
          {!doc.scheduled && doc.reviewRequested && <><Icon name="send" size={16} /> أرسلها {doc.reviewRequested.by} للمراجعة <RelTime at={doc.reviewRequested.at} />.{staff && ' راجع المعاينة ثم انشر.'}</>}
          {!doc.scheduled && !doc.reviewRequested && doc.hidden && <><Icon name="eyeOff" size={16} /> مسحوبة من الموقع — لا يراها الزوار.</>}
        </div>
      )}

      <div className="st-ed-body">
        <div className="st-ed-form">
          <Checks report={report} kind={kind} />
          {kind === 'page'
            ? <PageForm d={draft as PageData} set={set as (p: Partial<PageData>) => void} onSection={id => scrollTo.current(id)} />
            : kind === 'work'
            ? <WorkForm d={draft as WorkData} set={set as (p: Partial<WorkData>) => void} liveSlug={doc.live?.slug} />
            : <InsightForm d={draft as InsightData} set={set as (p: Partial<InsightData>) => void} topics={topics} liveSlug={doc.live?.slug} />}
        </div>
        {showPreview && <LivePreview docId={doc.id} path={path} device={device} pingRef={ping} scrollRef={scrollTo} />}
      </div>

      {sheet && <PublishSheet title={title} changes={view.changes} report={report} isLive={isLive} onClose={() => setSheet(false)} onPublish={publish} onSchedule={schedule} />}
      {ceremony && <Ceremony path={ceremony.path} kind={kind} title={title} firstTime={ceremony.firstTime} onClose={() => setCeremony(null)} />}
      {history && (
        <Drawer title="السجل والنسخ السابقة" onClose={() => setHistory(false)}>
          {view.revisions.length === 0 ? <p className="pt-dim">لا توجد نسخ محفوظة بعد — تُحفظ نسخة عند كل نشر.</p> : (
            <ol className="st-revs">
              {view.revisions.map(r => (
                <li key={r.id}>
                  <div><strong>{r.note}</strong><span className="pt-dim">{r.by} · <RelTime at={r.at} /></span></div>
                  <button type="button" className="pt-btn pt-btn-sm" onClick={async () => {
                    if (!(await confirm('استرجاع هذه النسخة كمسودة؟ لن يتغير الموقع حتى تنشر، ونسختك الحالية تُحفظ في السجل.'))) return
                    await act('restore', { revId: r.id }); setHistory(false); toast('استُرجعت كمسودة — راجعها في المعاينة', 'success')
                  }}><Icon name="replay" size={14} /> استرجاع</button>
                </li>
              ))}
            </ol>
          )}
        </Drawer>
      )}
    </div>
  )
}
