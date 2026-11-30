import { RANGES, type RangeInfo, type RangeKey } from './types'

const DAY = 86_400_000

/** Today's date in Riyadh as YYYY-MM-DD. */
export function riyadhToday(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Riyadh', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now)
}

const toDate = (s: string) => new Date(`${s}T00:00:00Z`)
const key = (d: Date) => d.toISOString().slice(0, 10)
const add = (s: string, days: number) => key(new Date(toDate(s).getTime() + days * DAY))
const spanDays = (a: string, b: string) => Math.round((toDate(b).getTime() - toDate(a).getTime()) / DAY) + 1

export function isRangeKey(v: unknown): v is RangeKey {
  return RANGES.some(r => r.key === v)
}

/**
 * A reporting window and the equally long window right before it (for "vs
 * previous period"). Windows include today, in Riyadh time.
 */
export function rangeInfo(k: RangeKey, now = new Date()): RangeInfo {
  const today = riyadhToday(now)
  const label = RANGES.find(r => r.key === k)?.label ?? ''
  let since: string, until: string
  if (k === 'this_month') {
    since = `${today.slice(0, 8)}01`; until = today
  } else if (k === 'last_month') {
    const firstThis = toDate(`${today.slice(0, 8)}01`)
    const lastPrev = new Date(firstThis.getTime() - DAY)
    since = `${key(lastPrev).slice(0, 8)}01`; until = key(lastPrev)
  } else {
    const n = Number(k.replace('d', ''))
    until = today; since = add(today, -(n - 1))
  }
  const days = spanDays(since, until)
  const prevUntil = add(since, -1)
  const prevSince = k === 'last_month' ? `${prevUntil.slice(0, 8)}01` : add(prevUntil, -(days - 1))
  return { key: k, label, since, until, prevSince, prevUntil, days }
}

/** How far through the calendar month we are (for budget pacing). */
export function monthProgress(now = new Date()): { day: number; daysInMonth: number } {
  const t = riyadhToday(now)
  const y = Number(t.slice(0, 4)), m = Number(t.slice(5, 7))
  return { day: Number(t.slice(8, 10)), daysInMonth: new Date(Date.UTC(y, m, 0)).getUTCDate() }
}
