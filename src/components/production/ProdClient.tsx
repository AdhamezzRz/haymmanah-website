'use client'

/**
 * Interactive bits of the production page: the silent viewfinder mosaic, the
 * click-to-play reels (always with sound — our people-in-footage policy), and
 * the lightbox player.
 */
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import Link from 'next/link'

type Clip = { video: string; poster: string; title?: string }

const PlayerCtx = createContext<(c: Clip) => void>(() => {})

export function PlayerProvider({ children }: { children: React.ReactNode }) {
  const [clip, setClip] = useState<Clip | null>(null)
  const open = useCallback((c: Clip) => setClip(c), [])
  return (
    <PlayerCtx.Provider value={open}>
      {children}
      {clip && <Lightbox clip={clip} onClose={() => setClip(null)} />}
    </PlayerCtx.Provider>
  )
}

function Lightbox({ clip, onClose }: { clip: Clip; onClose: () => void }) {
  const close = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null
    close.current?.focus()
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', k)
    document.documentElement.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', k); document.documentElement.style.overflow = ''; prev?.focus() }
  }, [onClose])
  return (
    <div className="pd-lightbox" role="dialog" aria-modal="true" aria-label={clip.title ?? 'تشغيل الفيديو'} onClick={onClose}>
      <div className="pd-lightbox-frame" onClick={e => e.stopPropagation()}>
        <video src={clip.video} poster={clip.poster} controls autoPlay playsInline />
        {clip.title && <p>{clip.title}</p>}
      </div>
      <button ref={close} type="button" className="pd-lightbox-close" onClick={onClose} aria-label="إغلاق">✕</button>
    </div>
  )
}

function usePlayer() { return useContext(PlayerCtx) }

/** Running SMPTE-style timecode for the viewfinder (decorative). */
function Timecode() {
  const [t, setT] = useState('00:00:00:00')
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const start = performance.now()
    let raf = 0
    const tick = (now: number) => {
      const ms = now - start
      const f = Math.floor((ms / 1000) * 25) % 25
      const s = Math.floor(ms / 1000)
      const p = (n: number) => String(n).padStart(2, '0')
      setT(`${p(Math.floor(s / 3600))}:${p(Math.floor(s / 60) % 60)}:${p(s % 60)}:${p(f)}`)
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [])
  return <span className="pd-tc" dir="ltr" aria-hidden="true">{t}</span>
}

/** Muted loop that only plays while on screen (and never with reduced motion). */
function Loop({ v }: { v: Clip }) {
  const ref = useRef<HTMLVideoElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) void el.play().catch(() => {}); else el.pause() }, { threshold: 0.2 })
    io.observe(el)
    return () => io.disconnect()
  }, [])
  return <video ref={ref} src={v.video} poster={v.poster} muted loop playsInline preload="none" aria-hidden="true" />
}

export function Viewfinder({ wall, showreel, label }: { wall: Clip[]; showreel?: Clip; label: string }) {
  const play = usePlayer()
  const tiles = wall.slice(0, 5)
  return (
    <div className="pd-vf" data-count={tiles.length}>
      <div className="pd-vf-grid">
        {tiles.map((v, i) => <div key={v.video + i} className="pd-vf-tile"><Loop v={v} /></div>)}
      </div>
      <span className="pd-vf-corner" data-c="tl" /><span className="pd-vf-corner" data-c="tr" />
      <span className="pd-vf-corner" data-c="bl" /><span className="pd-vf-corner" data-c="br" />
      <div className="pd-vf-hud">
        <span className="pd-rec"><i /> REC</span>
        <Timecode />
        <span className="pd-vf-fmt" dir="ltr">4K · 25p</span>
      </div>
      {showreel && (
        <button type="button" className="pd-vf-play" onClick={() => play({ ...showreel, title: label })}>
          <span className="pd-play-ico" aria-hidden="true" />
          <span>شاهد الشو ريل</span>
        </button>
      )}
    </div>
  )
}

export function ReelCard({ v, client, sector, href }: { v: Clip; client: string; sector: string; href?: string }) {
  const play = usePlayer()
  return (
    <article className="pd-reel">
      <button type="button" className="pd-reel-media" onClick={() => play({ ...v, title: `${client} · ${sector}` })} aria-label={`تشغيل مقطع ${client} بالصوت`}>
        <img src={v.poster} alt="" loading="lazy" />
        <span className="pd-reel-sector">{sector}</span>
        <span className="pd-play-ico" aria-hidden="true" />
      </button>
      <div className="pd-reel-cap">
        <strong>{client}</strong>
        {href && <Link href={href}>دراسة الحالة ←</Link>}
      </div>
    </article>
  )
}

type PItem = { video: string; poster: string; title: string; client?: string; href?: string; cat: string; catLabel: string }

/**
 * «أعمال قسم التصوير» — the department's portfolio, filterable by category.
 * Posters only until a card is pressed; the clip then opens with sound.
 */
export function Portfolio({ categories }: { categories: { id: string; label: string; items: Omit<PItem, 'cat' | 'catLabel'>[] }[] }) {
  const play = usePlayer()
  const cats = categories.filter(c => c.items.length)
  // «الكل» deals one work from each field in turn, so the first screen shows the range.
  const all: PItem[] = []
  for (let i = 0, max = Math.max(0, ...cats.map(c => c.items.length)); i < max; i++) {
    for (const c of cats) if (c.items[i]) all.push({ ...c.items[i], cat: c.id, catLabel: c.label })
  }
  const [tab, setTab] = useState('all')
  const [more, setMore] = useState(false)
  const items = tab === 'all' ? all : all.filter(x => x.cat === tab)
  const LIMIT = 12
  const shown = more ? items : items.slice(0, LIMIT)
  const pick = (id: string) => { setTab(id); setMore(false) }
  return (
    <>
      <div className="pd-pf-tabs" role="tablist" aria-label="تصنيفات الأعمال">
        {[{ id: 'all', label: 'الكل', n: all.length }, ...cats.map(c => ({ id: c.id, label: c.label, n: c.items.length }))].map(t => (
          <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} aria-controls="pd-pf-grid" className="pd-pf-tab" onClick={() => pick(t.id)}>
            {t.label}<span>{t.n.toLocaleString('ar-SA')}</span>
          </button>
        ))}
      </div>
      <div className="pd-pf-grid" id="pd-pf-grid" role="tabpanel">
        {shown.map((x, i) => (
          <article key={x.video + i} className="pd-pf-card">
            <button type="button" className="pd-pf-media" onClick={() => play({ video: x.video, poster: x.poster, title: [x.title, x.client].filter(Boolean).join(' · ') })}
              aria-label={`تشغيل ${x.title} بالصوت`}>
              <img src={x.poster} alt="" loading="lazy" />
              <span className="pd-play-ico" aria-hidden="true" />
            </button>
            <div className="pd-pf-cap">
              {tab === 'all' && <span className="pd-pf-cat">{x.catLabel}</span>}
              <strong>{x.title}</strong>
              {x.client && (x.href ? <Link href={x.href}>{x.client} ←</Link> : <span>{x.client}</span>)}
            </div>
          </article>
        ))}
      </div>
      {items.length > LIMIT && (
        <div className="pd-pf-more">
          <button type="button" className="pd-btn pd-btn-line" onClick={() => setMore(m => !m)}>
            {more ? 'عرض أقل' : `عرض كل الأعمال (${items.length.toLocaleString('ar-SA')})`}
          </button>
        </div>
      )}
    </>
  )
}
