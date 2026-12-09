'use client'

/**
 * Browser-side media pipeline for the studio.
 *
 * Images are decoded, resized to at most 2400px on the long edge and
 * re-encoded as WebP (JPEG where the browser can't encode WebP) before they
 * leave the device, so a 9 MB phone photo usually lands as ~400 KB. For every
 * file we also measure dimensions, the dominant colour and a 24px blurred
 * placeholder; videos get a poster frame captured at ~1s. Upload goes in
 * chunks with retry/resume, reporting progress as it goes.
 */
import type { MediaItem } from '@/portal/studio/shared'

export interface Prepared {
  blob: Blob
  mime: string
  name: string
  kind: 'image' | 'video'
  meta: { w?: number; h?: number; duration?: number; color?: string; lqip?: string; origBytes: number; poster?: string }
}

export type Phase = 'prepare' | 'upload' | 'finish' | 'done' | 'error'
export interface Progress { phase: Phase; pct: number; saved?: number; error?: string }

const MAX_EDGE = 2400

function canvas(w: number, h: number) {
  const c = document.createElement('canvas')
  c.width = w; c.height = h
  return c
}

function toBlob(c: HTMLCanvasElement, type: string, q: number): Promise<Blob | null> {
  return new Promise(r => c.toBlob(b => r(b), type, q))
}

/** Saturation-weighted average colour — picks the brand colour, not the grey background. */
export function dominantColor(src: CanvasImageSource, sw: number, sh: number): string {
  const c = canvas(24, 24)
  const ctx = c.getContext('2d', { willReadFrequently: true })!
  ctx.drawImage(src, 0, 0, sw, sh, 0, 0, 24, 24)
  const d = ctx.getImageData(0, 0, 24, 24).data
  let r = 0, g = 0, b = 0, wsum = 0
  for (let i = 0; i < d.length; i += 4) {
    const R = d[i], G = d[i + 1], B = d[i + 2]
    const max = Math.max(R, G, B), min = Math.min(R, G, B)
    const sat = max ? (max - min) / max : 0
    const lum = (max + min) / 510
    const w = 0.15 + sat * sat * 3 * (lum > 0.08 && lum < 0.92 ? 1 : 0.2)
    r += R * w; g += G * w; b += B * w; wsum += w
  }
  const hex = (n: number) => Math.round(n / wsum).toString(16).padStart(2, '0')
  return `#${hex(r)}${hex(g)}${hex(b)}`
}

export function lqip(src: CanvasImageSource, sw: number, sh: number): string {
  const w = 24, h = Math.max(1, Math.round((24 * sh) / sw))
  const c = canvas(w, h)
  c.getContext('2d')!.drawImage(src, 0, 0, sw, sh, 0, 0, w, h)
  const webp = c.toDataURL('image/webp', 0.5)
  return webp.startsWith('data:image/webp') ? webp : c.toDataURL('image/jpeg', 0.5)
}

async function prepareImage(file: File): Promise<Prepared> {
  const bmp = await createImageBitmap(file).catch(() => null)
  if (!bmp) throw new Error('تعذّر قراءة الصورة — جرّب JPG أو PNG')
  const meta = { w: bmp.width, h: bmp.height, color: dominantColor(bmp, bmp.width, bmp.height), lqip: lqip(bmp, bmp.width, bmp.height), origBytes: file.size }
  // Animated GIFs and already-small WebP/AVIF files go up untouched.
  const keep = file.type === 'image/gif' || ((file.type === 'image/webp' || file.type === 'image/avif') && file.size < 600_000 && Math.max(bmp.width, bmp.height) <= MAX_EDGE)
  if (keep) return { blob: file, mime: file.type, name: file.name, kind: 'image', meta }
  const scale = Math.min(1, MAX_EDGE / Math.max(bmp.width, bmp.height))
  const w = Math.round(bmp.width * scale), h = Math.round(bmp.height * scale)
  const c = canvas(w, h)
  const ctx = c.getContext('2d')!
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(bmp, 0, 0, w, h)
  bmp.close()
  let blob = await toBlob(c, 'image/webp', 0.84)
  let mime = 'image/webp'
  if (!blob || blob.type !== 'image/webp') { blob = await toBlob(c, 'image/jpeg', 0.86); mime = 'image/jpeg' }
  if (!blob) throw new Error('تعذّر ضغط الصورة')
  // Never make a file bigger than the original.
  if (blob.size >= file.size && ['image/jpeg', 'image/png', 'image/webp'].includes(file.type) && scale === 1) {
    return { blob: file, mime: file.type, name: file.name, kind: 'image', meta: { ...meta, w, h } }
  }
  const name = file.name.replace(/\.[^.]+$/, '') + (mime === 'image/webp' ? '.webp' : '.jpg')
  return { blob, mime, name, kind: 'image', meta: { ...meta, w, h } }
}

/** Load a video far enough to read its size and grab a frame. */
export function videoFrame(url: string, at = 1): Promise<{ w: number; h: number; duration: number; poster: string; color: string; lqip: string }> {
  return new Promise((resolve, reject) => {
    const v = document.createElement('video')
    v.muted = true; v.playsInline = true; v.preload = 'auto'; v.crossOrigin = 'anonymous'
    const fail = () => reject(new Error('تعذّر قراءة الفيديو — صدّره MP4 (H.264)'))
    const t = setTimeout(fail, 20000)
    v.onerror = () => { clearTimeout(t); fail() }
    v.onloadedmetadata = () => { v.currentTime = Math.min(at, Math.max(0, v.duration / 3)) }
    v.onseeked = () => {
      clearTimeout(t)
      const w = v.videoWidth, h = v.videoHeight
      const scale = Math.min(1, 1280 / Math.max(w, h))
      const c = canvas(Math.round(w * scale), Math.round(h * scale))
      c.getContext('2d')!.drawImage(v, 0, 0, c.width, c.height)
      resolve({ w, h, duration: v.duration, poster: c.toDataURL('image/jpeg', 0.82), color: dominantColor(c, c.width, c.height), lqip: lqip(c, c.width, c.height) })
    }
    v.src = url
  })
}

async function prepareVideo(file: File): Promise<Prepared> {
  const url = URL.createObjectURL(file)
  try {
    const f = await videoFrame(url)
    return { blob: file, mime: file.type, name: file.name, kind: 'video', meta: { w: f.w, h: f.h, duration: f.duration, color: f.color, lqip: f.lqip, poster: f.poster, origBytes: file.size } }
  } finally {
    URL.revokeObjectURL(url)
  }
}

export const ACCEPT = 'image/jpeg,image/png,image/webp,image/gif,image/avif,video/mp4,video/quicktime,video/webm'

export async function prepare(file: File): Promise<Prepared> {
  if (file.type.startsWith('image/')) return prepareImage(file)
  if (file.type.startsWith('video/')) return prepareVideo(file)
  throw new Error('نوع غير مدعوم')
}

async function call<T>(input: string, init: RequestInit): Promise<T> {
  const res = await fetch(input, { ...init, cache: 'no-store' })
  const body = await res.json().catch(() => ({}))
  if (!res.ok) throw Object.assign(new Error(body.error ?? 'تعذّر الرفع'), { status: res.status, body })
  return body as T
}

export async function uploadFile(
  file: File,
  extra: { alt?: string; people?: boolean; client?: string; production?: string; tags?: string[] },
  onProgress: (p: Progress) => void,
): Promise<MediaItem> {
  onProgress({ phase: 'prepare', pct: 0 })
  const p = await prepare(file)
  const saved = p.meta.origBytes > p.blob.size ? 1 - p.blob.size / p.meta.origBytes : 0
  const { id, chunk } = await call<{ id: string; chunk: number }>('/api/studio/media', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ op: 'start', name: p.name, mime: p.mime, bytes: p.blob.size }),
  })
  let offset = 0
  let tries = 0
  while (offset < p.blob.size) {
    const part = p.blob.slice(offset, offset + chunk)
    try {
      const r = await call<{ received: number }>(`/api/studio/media?id=${id}&offset=${offset}`, { method: 'PUT', body: part })
      offset = r.received
      tries = 0
      onProgress({ phase: 'upload', pct: offset / p.blob.size, saved })
    } catch (e) {
      const err = e as Error & { status?: number; body?: { offset?: number } }
      if (err.status === 409 && typeof err.body?.offset === 'number') { offset = err.body.offset; continue }
      if (++tries > 4 || (err.status && err.status < 500 && err.status !== 408)) throw err
      await new Promise(r => setTimeout(r, 800 * tries))
    }
  }
  onProgress({ phase: 'finish', pct: 1, saved })
  const { item } = await call<{ item: MediaItem }>('/api/studio/media', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ op: 'finish', id, meta: { ...p.meta, ...extra } }),
  })
  onProgress({ phase: 'done', pct: 1, saved })
  return item
}

/** Fill in size/colour/placeholder for items the server indexed without them (existing site files). */
export async function enrichFromElement(el: HTMLImageElement): Promise<Partial<MediaItem> | null> {
  if (!el.naturalWidth) return null
  try {
    return { w: el.naturalWidth, h: el.naturalHeight, color: dominantColor(el, el.naturalWidth, el.naturalHeight), lqip: lqip(el, el.naturalWidth, el.naturalHeight) }
  } catch {
    return { w: el.naturalWidth, h: el.naturalHeight }
  }
}
