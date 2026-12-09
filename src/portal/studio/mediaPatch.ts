/** Whitelisted, type-checked fields a client may set on a media item. */
type Obj = Record<string, unknown>
const num = (v: unknown, max: number) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= max ? v : undefined)

export function enrichPatch(m: Obj, includeTech: boolean): Obj {
  const out: Obj = {}
  if (typeof m.alt === 'string') out.alt = m.alt.slice(0, 300)
  if (typeof m.caption === 'string') out.caption = m.caption.slice(0, 500)
  if (typeof m.people === 'boolean') out.people = m.people
  if (typeof m.client === 'string') out.client = m.client.slice(0, 64) || undefined
  if (typeof m.production === 'string') out.production = m.production.slice(0, 64) || undefined
  if (Array.isArray(m.tags)) out.tags = m.tags.map(t => String(t).trim().slice(0, 40)).filter(Boolean).slice(0, 12)
  if (m.focal && typeof m.focal === 'object') {
    const f = m.focal as Obj
    const x = num(f.x, 100), y = num(f.y, 100)
    if (x !== undefined && y !== undefined) out.focal = { x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 }
  }
  if (m.focal === null) out.focal = undefined
  if (includeTech) {
    const w = num(m.w, 20000), h = num(m.h, 20000), d = num(m.duration, 86400), ob = num(m.origBytes, 5e9)
    if (w) out.w = Math.round(w)
    if (h) out.h = Math.round(h)
    if (d) out.duration = Math.round(d * 10) / 10
    if (ob) out.origBytes = Math.round(ob)
    if (typeof m.color === 'string' && /^#[0-9a-f]{6}$/i.test(m.color)) out.color = m.color
    if (typeof m.lqip === 'string' && /^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(m.lqip) && m.lqip.length < 4000) out.lqip = m.lqip
  }
  return out
}
