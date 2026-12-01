/**
 * Turns a lesson's beats into a timed track and answers "what is on screen
 * at time t?". Pure — shared by the player, the thumbnails and the hub.
 */
import voice from './voice.json'
import { spoken, voiceHash, type Beat, type Lesson, type LearnScreen, type SceneValue } from './lessons'

/** Cursor glide (ms) and when the click lands. */
export const MOVE_MS = 850
export const DRAG_MS = 1350
export const CLICK_AT = 950
const TYPE_START = 1050
const TAIL = 650

interface Clip { hash: string; ms: number }
const CLIPS = (voice as { clips: Record<string, Clip> }).clips

export interface TimedBeat {
  beat: Beat
  index: number
  start: number
  dur: number
  /** Voice file + length, when a recording matches this exact line. */
  clip: { src: string; ms: number } | null
  /** When `set`/`toast` take effect, ms from the beat's start. */
  setAt: number
  typeMs: number
}

export interface Track { lesson: Lesson; beats: TimedBeat[]; total: number; voiced: boolean }

const charMs = (len: number) => Math.max(28, Math.min(85, 1700 / Math.max(1, len)))

export function buildTrack(lesson: Lesson): Track {
  let t = 0
  let voicedAll = true
  const beats = lesson.beats.map((beat, index) => {
    const rec = CLIPS[`${lesson.id}-${index}`]
    const clip = rec && rec.hash === voiceHash(spoken(beat)) ? { src: `/learn/voice/${lesson.id}-${index}.m4a`, ms: rec.ms } : null
    if (!clip) voicedAll = false
    const setAt = beat.drag ? DRAG_MS + 120 : beat.click ? CLICK_AT + 90 : 0
    const typeMs = beat.type ? beat.type.text.length * charMs(beat.type.text.length) : 0
    const speech = clip ? clip.ms + TAIL : beat.say.length * 62 + 900
    const action = Math.max(beat.type ? TYPE_START + typeMs : 0, setAt) + 900
    const floor = beat.screen === 'intro' || beat.screen === 'outro' ? 3200 : 2400
    const dur = Math.round(Math.max(speech, action, beat.min ?? 0, floor))
    const tb: TimedBeat = { beat, index, start: t, dur, clip, setAt, typeMs }
    t += dur
    return tb
  })
  return { lesson, beats, total: t, voiced: voicedAll }
}

export function beatAt(track: Track, t: number): number {
  const { beats } = track
  for (let i = beats.length - 1; i >= 0; i--) if (t >= beats[i]!.start) return i
  return 0
}

export interface Frame {
  index: number
  screen: LearnScreen
  values: Record<string, SceneValue>
  cursor: string | null
  focus: string | null
  toast: string | null
  /** A click ripple is showing (its id changes per click). */
  click: string | null
  /** Card being dragged and where it is going. */
  drag: { card: string; to: string } | null
  /** Field currently receiving typed text (shows a caret). */
  typing: string | null
  subtitle: string
}

/** Everything on screen at local time `local` (ms) inside beat `index`. */
export function frameAt(track: Track, index: number, local: number): Frame {
  const values: Record<string, SceneValue> = {}
  let screen: LearnScreen = 'intro'
  let cursor: string | null = null
  let focus: string | null = null
  let toast: string | null = null
  let click: string | null = null
  let drag: Frame['drag'] = null
  let typing: string | null = null

  track.beats.slice(0, index + 1).forEach((tb, j) => {
    const b = tb.beat
    const now = j === index
    if (b.screen) {
      screen = b.screen
      if (b.screen === 'intro' || b.screen === 'outro') { cursor = null; focus = null }
    }
    if (b.cursor !== undefined) cursor = b.cursor
    if (b.focus !== undefined) focus = b.focus
    const committed = !now || local >= tb.setAt
    if (b.type) {
      const n = now ? Math.max(0, Math.min(b.type.text.length, Math.floor((local - TYPE_START) / charMs(b.type.text.length)))) : b.type.text.length
      values[b.type.field] = b.type.text.slice(0, n)
      if (now && n < b.type.text.length) typing = b.type.field
    }
    if (committed) {
      if (b.set) Object.assign(values, b.set)
      if (b.toast !== undefined) toast = b.toast
    }
    if (now && b.click && local >= CLICK_AT && local < CLICK_AT + 650) click = `${index}`
    if (now && b.drag && !committed && b.cursor) drag = { card: b.drag, to: b.cursor }
  })

  return { index, screen, values, cursor, focus, toast, click, drag, typing, subtitle: track.beats[index]?.beat.say ?? '' }
}

/** A representative still for thumbnails: the first real screen, fully played. */
export function posterFrame(track: Track): Frame {
  const i = Math.max(0, track.beats.findIndex(b => b.beat.screen && b.beat.screen !== 'intro'))
  const f = frameAt(track, i, 1e9)
  return { ...f, cursor: null, focus: null, toast: null, click: null, drag: null, typing: null }
}

export function fmtClock(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

export function fmtMinutes(ms: number): string {
  const m = Math.max(1, Math.round(ms / 60000))
  return m === 1 ? 'دقيقة' : m === 2 ? 'دقيقتين' : `${m.toLocaleString('ar-EG')} دقائق`
}
