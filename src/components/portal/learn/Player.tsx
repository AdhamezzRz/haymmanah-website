'use client'

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { Icon } from '../Icon'
import { Screen, StageCanvas, STAGE_W, STAGE_H, DealCard, TaskCard } from './Stage'
import { buildTrack, beatAt, frameAt, fmtClock, MOVE_MS, DRAG_MS, type Frame, type Track } from '@/portal/learn/timeline'
import type { Lesson } from '@/portal/learn/lessons'

/* ── small persisted bits (per viewer, best effort) ─────────────────── */

const DONE_KEY = 'hm-learn-done'
const PREFS_KEY = 'hm-learn-prefs'
const read = <T,>(k: string, d: T): T => { try { const r = localStorage.getItem(k); return r ? (JSON.parse(r) as T) : d } catch { return d } }
const write = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch { /* private mode */ } }

export function useLearnDone() {
  const [done, setDone] = useState<string[]>([])
  useEffect(() => {
    const load = () => setDone(read<string[]>(DONE_KEY, []))
    load()
    window.addEventListener('hm-learn-done', load)
    window.addEventListener('storage', load)
    return () => { window.removeEventListener('hm-learn-done', load); window.removeEventListener('storage', load) }
  }, [])
  const mark = useCallback((id: string) => {
    const cur = read<string[]>(DONE_KEY, [])
    if (!cur.includes(id)) { write(DONE_KEY, [...cur, id]); window.dispatchEvent(new Event('hm-learn-done')) }
  }, [])
  return { done, mark }
}

interface Prefs { captions: boolean; voice: boolean; rate: number }
const RATES = [1, 1.25, 1.5]

/* ── geometry ───────────────────────────────────────────────────────── */

interface Box { x: number; y: number; w: number; h: number }

function measure(stage: HTMLElement | null, key: string | null, scale: number): Box | null {
  if (!stage || !key) return null
  const el = stage.querySelector<HTMLElement>(`[data-k="${CSS.escape(key)}"]`)
  if (!el) return null
  const s = stage.getBoundingClientRect(), r = el.getBoundingClientRect()
  return { x: (r.left - s.left) / scale, y: (r.top - s.top) / scale, w: r.width / scale, h: r.height / scale }
}

/** Where the pointer rests on a target: centre, or near the top of a board column. */
function aim(b: Box, key: string): { x: number; y: number } {
  if (key.startsWith('col-')) return { x: b.x + b.w / 2, y: b.y + 92 }
  if (key === 'nav') return { x: b.x + b.w * 0.55, y: b.y + b.h * 0.38 }
  return { x: b.x + Math.min(b.w / 2, b.w - 22), y: b.y + b.h * 0.56 }
}

/* ── the player ─────────────────────────────────────────────────────── */

export function LessonPlayer({ lesson, next, showTranscript = true }: { lesson: Lesson; next?: Lesson | null; showTranscript?: boolean }) {
  const track: Track = useMemo(() => buildTrack(lesson), [lesson])
  const { mark } = useLearnDone()

  const shellRef = useRef<HTMLDivElement>(null)
  const fitRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const barRef = useRef<HTMLDivElement>(null)
  const fillRef = useRef<HTMLDivElement>(null)
  const timeRef = useRef<HTMLSpanElement>(null)
  const listRef = useRef<HTMLOListElement>(null)

  const tRef = useRef(0)
  const beatRef = useRef(-1)
  const keyRef = useRef('')
  const audios = useRef<(HTMLAudioElement | null)[]>([])

  const [frame, setFrame] = useState<Frame>(() => frameAt(track, 0, 0))
  const [playing, setPlaying] = useState(false)
  const [started, setStarted] = useState(false)
  const [ended, setEnded] = useState(false)
  const [scale, setScale] = useState(0.5)
  const [full, setFull] = useState(false)
  const [prefs, setPrefs] = useState<Prefs>({ captions: true, voice: true, rate: 1 })
  const [cursor, setCursor] = useState<{ x: number; y: number } | null>(null)
  const [spot, setSpot] = useState<Box | null>(null)
  const [ghost, setGhost] = useState<{ key: string; fx: number; fy: number; tx: number; ty: number; w: number } | null>(null)
  const [reduced, setReduced] = useState(false)

  useEffect(() => {
    setPrefs(p => ({ ...p, ...read<Partial<Prefs>>(PREFS_KEY, {}) }))
    setReduced(window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  }, [])
  const setPref = <K extends keyof Prefs>(k: K, val: Prefs[K]) => setPrefs(p => { const n = { ...p, [k]: val }; write(PREFS_KEY, n); return n })

  /* scale the 1280×720 canvas to the available box */
  useEffect(() => {
    const el = fitRef.current
    if (!el) return
    const fit = () => {
      const w = el.clientWidth
      const h = full ? window.innerHeight - 160 : Infinity
      setScale(Math.max(0.2, Math.min(w / STAGE_W, h / STAGE_H)))
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    window.addEventListener('resize', fit)
    return () => { ro.disconnect(); window.removeEventListener('resize', fit) }
  }, [full])

  useEffect(() => {
    const on = () => setFull(document.fullscreenElement === shellRef.current)
    document.addEventListener('fullscreenchange', on)
    return () => document.removeEventListener('fullscreenchange', on)
  }, [])

  /* ── voice ── */
  const stopVoice = useCallback(() => { audios.current.forEach(a => a?.pause()) }, [])
  const playVoice = useCallback((i: number, local: number) => {
    stopVoice()
    const clip = track.beats[i]?.clip
    if (!prefs.voice || !clip || local >= clip.ms - 80) return
    let a = audios.current[i]
    if (!a) { a = new Audio(clip.src); a.preload = 'auto'; audios.current[i] = a }
    try { a.currentTime = local / 1000 } catch { /* not seekable yet */ }
    a.playbackRate = prefs.rate
    a.play().catch(() => { /* autoplay refused — subtitles still run */ })
  }, [track, prefs.voice, prefs.rate, stopVoice])

  useEffect(() => () => { audios.current.forEach(a => { if (a) { a.pause(); a.src = '' } }) }, [])
  useEffect(() => { audios.current.forEach(a => { if (a) a.playbackRate = prefs.rate }) }, [prefs.rate])

  /* ── clock ── */
  const sync = useCallback((withVoice: boolean) => {
    const t = tRef.current
    const i = beatAt(track, t)
    const local = t - track.beats[i]!.start
    const f = frameAt(track, i, local)
    const key = `${i}|${f.screen}|${f.click}|${f.drag ? 1 : 0}|${f.typing}|${f.toast}|${f.cursor}|${f.focus}|${JSON.stringify(f.values)}`
    if (key !== keyRef.current) { keyRef.current = key; setFrame(f) }
    if (fillRef.current) fillRef.current.style.width = `${(t / track.total) * 100}%`
    if (timeRef.current) timeRef.current.textContent = `${fmtClock(t)} / ${fmtClock(track.total)}`
    if (i !== beatRef.current) {
      beatRef.current = i
      if (withVoice) playVoice(i, local)
    }
  }, [track, playVoice])

  useEffect(() => {
    if (!playing) { stopVoice(); return }
    const i = beatAt(track, tRef.current)
    beatRef.current = i
    playVoice(i, tRef.current - track.beats[i]!.start)
    let raf = 0
    let last = performance.now()
    const tick = (now: number) => {
      tRef.current = Math.min(track.total, tRef.current + (now - last) * prefs.rate)
      last = now
      sync(true)
      if (tRef.current >= track.total) { setPlaying(false); setEnded(true); mark(lesson.id); return }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [playing, track, prefs.rate, sync, playVoice, stopVoice, mark, lesson.id])

  useEffect(() => { if (!prefs.voice) stopVoice(); else if (playing) { const i = beatAt(track, tRef.current); playVoice(i, tRef.current - track.beats[i]!.start) } }, [prefs.voice]) // eslint-disable-line react-hooks/exhaustive-deps

  const seek = useCallback((t: number) => {
    tRef.current = Math.max(0, Math.min(track.total - 1, t))
    beatRef.current = -1
    setEnded(false)
    setStarted(true)
    sync(playing)
  }, [track, sync, playing])

  const toggle = useCallback(() => {
    if (ended) { tRef.current = 0; beatRef.current = -1; setEnded(false); sync(false) }
    setStarted(true)
    setPlaying(p => !p)
  }, [ended, sync])

  const stepBeat = (d: number) => {
    const i = Math.max(0, Math.min(track.beats.length - 1, beatAt(track, tRef.current) + d))
    seek(track.beats[i]!.start)
  }

  const fullscreen = () => {
    const el = shellRef.current
    if (!el) return
    if (document.fullscreenElement) void document.exitFullscreen()
    else void el.requestFullscreen?.().catch(() => {})
  }

  /* ── place cursor / spotlight / drag ghost after each frame ── */
  useLayoutEffect(() => {
    const st = stageRef.current
    const target = measure(st, frame.cursor, scale)
    setCursor(target && frame.cursor ? aim(target, frame.cursor) : null)
    setSpot(measure(st, frame.focus, scale))
  }, [frame, scale])

  const dragKey = frame.drag ? `${frame.index}:${frame.drag.card}` : null
  useLayoutEffect(() => {
    if (!frame.drag || !dragKey) { setGhost(null); return }
    const st = stageRef.current
    const card = measure(st, frame.drag.card, scale)
    const col = measure(st, frame.drag.to, scale)
    if (!card || !col) return
    // hold the card where the pointer rests on it (centre, upper half)
    const grab = { x: card.w / 2, y: Math.min(card.h / 2, 40) }
    const to = aim(col, frame.drag.to)
    setGhost({ key: dragKey, fx: card.x, fy: card.y, tx: to.x - grab.x, ty: to.y - grab.y, w: card.w })
  }, [dragKey, scale]) // eslint-disable-line react-hooks/exhaustive-deps

  /* keep the transcript's current line in view (inside the list only) */
  useEffect(() => {
    const list = listRef.current
    const li = list?.querySelector<HTMLElement>(`[data-i="${frame.index}"]`)
    if (list && li) list.scrollTo({ top: li.offsetTop - list.clientHeight / 3, behavior: reduced ? 'auto' : 'smooth' })
  }, [frame.index, reduced])

  const onKey = (e: React.KeyboardEvent) => {
    const k = e.key.toLowerCase()
    if (k === ' ' || k === 'k') { e.preventDefault(); toggle() }
    else if (k === 'arrowleft') { e.preventDefault(); stepBeat(1) }
    else if (k === 'arrowright') { e.preventDefault(); stepBeat(-1) }
    else if (k === 'm') setPref('voice', !prefs.voice)
    else if (k === 'c') setPref('captions', !prefs.captions)
    else if (k === 'f') fullscreen()
  }

  const onBar = (e: React.MouseEvent) => {
    const r = barRef.current?.getBoundingClientRect()
    if (!r) return
    seek(((r.right - e.clientX) / r.width) * track.total)
  }

  const chapters = track.beats.filter(b => b.beat.chapter)
  const glide = frame.drag ? DRAG_MS : MOVE_MS
  const noVoice = !track.beats.some(b => b.clip)

  return (
    <div className={`lr-player${showTranscript ? ' lr-player-wide' : ''}`}>
      <div ref={shellRef} className="lr-shell" data-full={full} tabIndex={0} onKeyDown={onKey} aria-label={`درس: ${lesson.title}. المسافة للتشغيل والإيقاف، والأسهم للتنقّل بين المقاطع.`}>
        <div ref={fitRef} className="lr-fit" onClick={() => started && toggle()}>
          <StageCanvas ref={stageRef} scale={scale} dark={!!frame.values.dark}>
            <div className="lr-scene" key={frame.screen}><Screen lesson={lesson} screen={frame.screen} v={frame.values} typing={frame.typing} dragging={frame.drag?.card ?? null} /></div>

            {spot && <div className="lr-spot" style={{ left: spot.x - 8, top: spot.y - 8, width: spot.w + 16, height: spot.h + 16 }} />}

            {ghost && frame.drag && (
              <div key={ghost.key} className="lr-ghost" style={{ width: ghost.w, ['--fx' as string]: `${ghost.fx}px`, ['--fy' as string]: `${ghost.fy}px`, ['--tx' as string]: `${ghost.tx}px`, ['--ty' as string]: `${ghost.ty}px`, animationDuration: `${DRAG_MS}ms` }}>
                {frame.drag.card === 'card-deal' ? <DealCard ghost /> : <TaskCard v={frame.values} ghost />}
              </div>
            )}

            <div className="lr-cursor" data-on={!!cursor} data-press={!!frame.click || !!frame.drag}
              style={{ transform: `translate(${cursor?.x ?? STAGE_W / 2}px, ${cursor?.y ?? STAGE_H / 2}px)`, transition: reduced ? 'opacity .2s' : frame.drag ? `transform ${DRAG_MS - 160}ms cubic-bezier(.45,.05,.25,1) 160ms, opacity .25s` : `transform ${glide}ms cubic-bezier(.45,.05,.25,1), opacity .25s` }}>
              {frame.click && cursor && <span key={frame.click} className="lr-ripple" />}
              <svg width="30" height="34" viewBox="0 0 30 34" aria-hidden><path d="M3 2l22 15.5-9.6 1.8 5.8 11.2-4.6 2.3-5.7-11.3L3 29z" fill="#141A3A" stroke="#fff" strokeWidth="2.2" strokeLinejoin="round" /></svg>
            </div>

            {frame.toast && <div className="lr-toast" key={frame.toast}><Icon name="check" size={18} /> {frame.toast}</div>}

            {!started && (
              <button type="button" className="lr-big-play" style={{ ['--lc' as string]: lesson.color }} onClick={e => { e.stopPropagation(); toggle() }} aria-label={`شغّل الدرس: ${lesson.title}`}>
                <span className="lr-title-eyebrow">مركز التعلّم · هيمنة</span>
                <b>{lesson.title}</b>
                <span className="lr-big-play-btn"><Icon name="play" size={44} /></span>
                <small>شغّل الدرس · {fmtClock(track.total)} · {noVoice ? 'مع ترجمة' : 'بصوت سعودي وترجمة'}</small>
              </button>
            )}

            {ended && (
              <div className="lr-end" onClick={e => e.stopPropagation()}>
                <div className="lr-end-in">
                  <span className="lr-end-check"><Icon name="check" size={34} /></span>
                  <h3>أحسنت! خلّصت «{lesson.title}»</h3>
                  <div className="lr-end-act">
                    <Link href={lesson.href} className="lr-cta">جرّبها بنفسك <Icon name="arrowLeft" size={18} /></Link>
                    {next && <Link href={`/portal/learn/${next.id}`} className="lr-cta lr-cta-2">الدرس التالي: {next.title}</Link>}
                    <button type="button" className="lr-cta lr-cta-3" onClick={toggle}><Icon name="replay" size={17} /> أعد الدرس</button>
                  </div>
                </div>
              </div>
            )}
          </StageCanvas>
        </div>

        {prefs.captions && (
          <div className="lr-caption" aria-live="polite">
            {started ? <span key={frame.index}>{frame.subtitle}</span> : <span className="lr-caption-idle">الترجمة تظهر هنا أثناء الدرس</span>}
          </div>
        )}

        <div className="lr-controls" dir="rtl">
          <button type="button" className="lr-c-btn lr-c-main" onClick={toggle} aria-label={playing ? 'إيقاف مؤقت' : 'تشغيل'}><Icon name={playing ? 'pause' : ended ? 'replay' : 'play'} size={20} /></button>
          <div ref={barRef} className="lr-bar" onClick={onBar} role="slider" aria-label="موضع الدرس" aria-valuemin={0} aria-valuemax={Math.round(track.total / 1000)} aria-valuenow={Math.round(tRef.current / 1000)} tabIndex={-1}>
            <div className="lr-bar-track"><div ref={fillRef} className="lr-bar-fill" /></div>
            {chapters.map(c => <i key={c.index} className="lr-bar-mark" style={{ insetInlineStart: `${(c.start / track.total) * 100}%` }} title={c.beat.chapter} />)}
          </div>
          <span ref={timeRef} className="lr-time">0:00 / {fmtClock(track.total)}</span>
          <button type="button" className="lr-c-btn" data-on={prefs.captions} onClick={() => setPref('captions', !prefs.captions)} aria-pressed={prefs.captions} title="الترجمة (C)"><Icon name="captions" size={19} /></button>
          <button type="button" className="lr-c-btn" data-on={prefs.voice} onClick={() => setPref('voice', !prefs.voice)} aria-pressed={prefs.voice} disabled={noVoice} title={noVoice ? 'لا يوجد تعليق صوتي لهذا الدرس بعد' : 'التعليق الصوتي (M)'}><Icon name={prefs.voice && !noVoice ? 'volume' : 'volumeOff'} size={19} /></button>
          <button type="button" className="lr-c-btn lr-rate" onClick={() => setPref('rate', RATES[(RATES.indexOf(prefs.rate) + 1) % RATES.length]!)} title="سرعة التشغيل">{prefs.rate.toLocaleString('ar-EG')}×</button>
          <button type="button" className="lr-c-btn" onClick={fullscreen} title="ملء الشاشة (F)"><Icon name="expand" size={18} /></button>
        </div>
      </div>

      {showTranscript && (
        <aside className="lr-transcript">
          <div className="lr-tr-head"><Icon name="captions" size={16} /> نص الدرس <small>اضغط أي سطر للانتقال إليه</small></div>
          <ol ref={listRef}>
            {track.beats.map(b => (
              <li key={b.index} data-i={b.index} data-now={b.index === frame.index && started} data-past={started && b.index < frame.index}>
                <button type="button" onClick={() => { seek(b.start); if (!playing) setPlaying(true) }}>
                  <span className="lr-tr-time">{fmtClock(b.start)}</span>
                  <span>{b.beat.chapter && <b className="lr-tr-ch">{b.beat.chapter}</b>}{b.beat.say}</span>
                </button>
              </li>
            ))}
          </ol>
        </aside>
      )}
    </div>
  )
}

/** Static still of a lesson — used as the card thumbnail in the hub. */
export function LessonThumb({ lesson }: { lesson: Lesson }) {
  const ref = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(0.22)
  const track = useMemo(() => buildTrack(lesson), [lesson])
  const still = useMemo(() => {
    const i = Math.max(0, track.beats.findIndex(b => b.beat.screen && b.beat.screen !== 'intro'))
    return frameAt(track, i, 1e9)
  }, [track])
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const fit = () => setScale(el.clientWidth / STAGE_W)
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return (
    <div ref={ref} className="lr-thumb" aria-hidden>
      <StageCanvas scale={scale}><Screen lesson={lesson} screen={still.screen} v={still.values} typing={null} dragging={null} /></StageCanvas>
    </div>
  )
}


