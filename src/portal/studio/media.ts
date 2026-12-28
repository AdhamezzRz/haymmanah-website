/**
 * Website studio — media library storage (server only).
 *
 * Uploaded files live next to the portal data, outside the app folder, in
 * `<DATA_DIR>/media/<yyyy>/<mm>/<id>.<ext>` so deploys never wipe them, and
 * are served by `/m/[...path]` with range support (video seeking) and
 * immutable caching. Uploads arrive in 8 MB chunks so a phone on a weak
 * connection — or a host with a request-size cap — can still send a 400 MB
 * reel; each chunk is appended to a temp file described by a small JSON
 * sidecar, which keeps it working across multiple server processes.
 *
 * Images are already resized and converted to WebP in the browser before
 * upload; the server only checks the bytes really are the type they claim.
 */
import { promises as fs, createReadStream } from 'fs'
import path from 'path'
import { randomUUID } from 'crypto'
import { DATA_DIR, store } from '../store'
import type { MediaItem, MediaUsage, DocKind } from './shared'
import { mediaRefs, docTitle } from './shared'
import { listDocs } from './docs'

export const MEDIA = 'site_media'
export const MEDIA_DIR = path.join(DATA_DIR, 'media')
const TMP_DIR = path.join(MEDIA_DIR, '.tmp')
export const CHUNK_MAX = 9 * 1024 * 1024

export const MIME_EXT: Record<string, string> = {
  'image/webp': 'webp', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/gif': 'gif', 'image/avif': 'avif',
  'video/mp4': 'mp4', 'video/webm': 'webm', 'video/quicktime': 'mov',
}
const EXT_MIME: Record<string, string> = Object.fromEntries(Object.entries(MIME_EXT).map(([m, e]) => [e, m]))
EXT_MIME.jpeg = 'image/jpeg'
EXT_MIME.m4v = 'video/mp4'

export const LIMITS = { image: 30 * 1024 * 1024, video: 700 * 1024 * 1024 }

export function mimeForFile(file: string): string {
  return EXT_MIME[path.extname(file).slice(1).toLowerCase()] ?? 'application/octet-stream'
}

/** Identify a file from its first bytes. Returns null for anything we don't accept. */
export function sniff(b: Uint8Array): string | null {
  const ascii = (from: number, to: number) => String.fromCharCode(...b.slice(from, to))
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg'
  if (b[0] === 0x89 && ascii(1, 4) === 'PNG') return 'image/png'
  if (ascii(0, 4) === 'GIF8') return 'image/gif'
  if (ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') return 'image/webp'
  if (b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return 'video/webm'
  if (ascii(4, 8) === 'ftyp') {
    const brand = ascii(8, 12)
    if (brand === 'avif' || brand === 'avis') return 'image/avif'
    if (brand === 'qt  ') return 'video/quicktime'
    return 'video/mp4'
  }
  return null
}

/** Resolve a `/m/...` path to a file inside MEDIA_DIR, refusing anything that escapes it. */
export function mediaFile(rel: string): string | null {
  if (!/^[a-z0-9][a-z0-9/_.-]*$/i.test(rel) || rel.includes('..') || rel.startsWith('.tmp')) return null
  const full = path.join(MEDIA_DIR, rel)
  return full.startsWith(MEDIA_DIR + path.sep) ? full : null
}

/* ── Chunked upload sessions ──────────────────────────────────────── */

interface UploadSession { id: string; name: string; mime: string; kind: 'image' | 'video'; bytes: number; userId: string; startedAt: number }

const sessionFile = (id: string) => path.join(TMP_DIR, `${id}.json`)
const partFile = (id: string) => path.join(TMP_DIR, `${id}.part`)
const ID_RE = /^[0-9a-f-]{36}$/

export async function startUpload(s: Omit<UploadSession, 'id' | 'startedAt'>): Promise<string> {
  await fs.mkdir(TMP_DIR, { recursive: true })
  await sweepStale()
  const id = randomUUID()
  await fs.writeFile(sessionFile(id), JSON.stringify({ ...s, id, startedAt: Date.now() }))
  await fs.writeFile(partFile(id), '')
  return id
}

export async function readSession(id: string): Promise<UploadSession | null> {
  if (!ID_RE.test(id)) return null
  try { return JSON.parse(await fs.readFile(sessionFile(id), 'utf8')) as UploadSession } catch { return null }
}

/** Append one chunk at `offset`. Returns the new size, or an error message. */
export async function appendChunk(id: string, offset: number, chunk: Uint8Array): Promise<number | string> {
  const s = await readSession(id)
  if (!s) return 'انتهت جلسة الرفع — أعد المحاولة'
  const size = (await fs.stat(partFile(id))).size
  if (offset !== size) return `offset:${size}`
  if (size + chunk.byteLength > s.bytes) return 'حجم الملف أكبر من المعلن'
  if (size === 0) {
    const kind = sniff(chunk.slice(0, 16))
    if (!kind || kind !== s.mime) return 'نوع الملف غير مدعوم أو لا يطابق امتداده'
  }
  await fs.appendFile(partFile(id), chunk)
  return size + chunk.byteLength
}

export async function finishUpload(id: string): Promise<{ src: string; bytes: number; session: UploadSession } | string> {
  const s = await readSession(id)
  if (!s) return 'انتهت جلسة الرفع — أعد المحاولة'
  const size = (await fs.stat(partFile(id))).size
  if (size !== s.bytes) return 'لم يكتمل رفع الملف'
  const now = new Date()
  const dir = `${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, '0')}`
  const rel = `${dir}/${id}.${MIME_EXT[s.mime]}`
  await fs.mkdir(path.join(MEDIA_DIR, dir), { recursive: true })
  await fs.rename(partFile(id), path.join(MEDIA_DIR, rel))
  await fs.unlink(sessionFile(id)).catch(() => {})
  return { src: `/m/${rel}`, bytes: size, session: s }
}

/** Store a small JPEG/WebP poster sent as a data URL. */
export async function savePoster(forSrc: string, dataUrl: string): Promise<string | null> {
  const m = /^data:(image\/(?:jpeg|webp));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl)
  if (!m || m[2].length > 2_000_000) return null
  const buf = Buffer.from(m[2], 'base64')
  if (sniff(buf.subarray(0, 16)) !== m[1]) return null
  const rel = forSrc.replace(/^\/m\//, '').replace(/\.[a-z0-9]+$/i, `-poster.${MIME_EXT[m[1]]}`)
  const full = mediaFile(rel)
  if (!full) return null
  await fs.writeFile(full, buf)
  return `/m/${rel}`
}

async function sweepStale() {
  try {
    const cutoff = Date.now() - 24 * 3600 * 1000
    for (const f of await fs.readdir(TMP_DIR)) {
      const full = path.join(TMP_DIR, f)
      if ((await fs.stat(full)).mtimeMs < cutoff) await fs.unlink(full).catch(() => {})
    }
  } catch { /* nothing to sweep */ }
}

export async function deleteMediaFiles(item: MediaItem) {
  for (const src of [item.src, item.poster]) {
    if (!src?.startsWith('/m/')) continue
    const full = mediaFile(src.slice(3))
    if (full) await fs.unlink(full).catch(() => {})
  }
}

/* ── Library ──────────────────────────────────────────────────────── */

export async function listMedia(): Promise<MediaItem[]> {
  await indexSiteMedia()
  return ((await store.list(MEDIA)) as unknown as MediaItem[]).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}

/** Where each media src is used across all docs (draft, live or scheduled copies). */
export async function mediaUsage(): Promise<Map<string, MediaUsage[]>> {
  const map = new Map<string, MediaUsage[]>()
  for (const d of await listDocs()) {
    const seen = new Set<string>()
    for (const copy of [d.draft, d.live, d.scheduled?.data]) {
      if (!copy) continue
      for (const r of mediaRefs(d.kind, copy)) {
        const k = `${r.src}|${r.where}`
        if (seen.has(k)) continue
        seen.add(k)
        const list = map.get(r.src) ?? []
        list.push({ docId: d.id, kind: d.kind as DocKind, title: docTitle(d.kind, d.draft), where: r.where })
        map.set(r.src, list)
      }
    }
  }
  return map
}

let indexing: Promise<void> | null = null

/**
 * Register the media that already ships with the site (public/work, public/logos)
 * so the library shows everything in one place. Dimensions and colours are
 * filled in later by the browser the first time each item is displayed.
 */
/**
 * Clips that were placed in muted autoplay slots but show identifiable people
 * (checked frame by frame on 2026-12-10). Placement alone can't tell us that.
 */
const KNOWN_PEOPLE = new Set([
  '/work/samara-clinic/video/reel.mp4',
  '/work/strong-shield/video/reel.mp4',
  '/work/symphony-clinic/video/reel.mp4',
])

async function applyPeopleCorrections() {
  const fix = await store.get('_site', 'media-people-fix-1')
  if (fix?.done) return
  for (const m of (await store.list(MEDIA)) as unknown as (MediaItem & { id: string })[]) {
    if (KNOWN_PEOPLE.has(m.src) && m.people !== true) await store.update(MEDIA, m.id, { people: true })
  }
  await store.upsert('_site', 'media-people-fix-1', { done: true })
}

/**
 * The production department's portfolio (public/portfolio/<category>/<clip>/reel.mp4
 * + poster.jpg, added 2026-12-28). Most of it shows people, so every clip is
 * registered as such: it can be used click-to-play, never in a muted autoplay slot.
 */
async function indexPortfolio() {
  const flag = await store.get('_site', 'media-index-portfolio-1')
  if (flag?.done) return
  const pub = path.join(process.cwd(), 'public')
  const root = path.join(pub, 'portfolio')
  const known = new Set(((await store.list(MEDIA)) as unknown as MediaItem[]).map(m => m.src))
  let cats: import('fs').Dirent[] = []
  try { cats = await fs.readdir(root, { withFileTypes: true }) } catch { /* none shipped */ }
  for (const c of cats.filter(e => e.isDirectory())) {
    for (const clip of (await fs.readdir(path.join(root, c.name), { withFileTypes: true })).filter(e => e.isDirectory())) {
      const dir = path.join(root, c.name, clip.name)
      const file = path.join(dir, 'reel.mp4')
      const src = `/portfolio/${c.name}/${clip.name}/reel.mp4`
      if (known.has(src)) continue
      let st
      try { st = await fs.stat(file) } catch { continue }
      let poster: string | undefined = `/portfolio/${c.name}/${clip.name}/poster.jpg`
      try { await fs.stat(path.join(dir, 'poster.jpg')) } catch { poster = undefined }
      await store.insert(MEDIA, {
        kind: 'video', src, name: `${c.name}/${clip.name}`, mime: 'video/mp4', bytes: st.size,
        poster, people: true, tags: ['قسم التصوير', c.name], source: 'site',
      })
    }
  }
  await store.upsert('_site', 'media-index-portfolio-1', { done: true })
}

function indexSiteMedia(): Promise<void> {
  indexing ??= (async () => {
    const flag = await store.get('_site', 'media-index')
    if (flag?.done) { await applyPeopleCorrections(); return indexPortfolio() }
    const pub = path.join(process.cwd(), 'public')
    const known = new Set(((await store.list(MEDIA)) as unknown as MediaItem[]).map(m => m.src))
    const docs = await listDocs('work')
    const people = new Set<string>()
    const muted = new Set<string>()
    for (const d of docs) {
      const w = d.draft as import('./shared').WorkData
      if (w.spotlightVideo) people.add(w.spotlightVideo.video)
      if (w.ambientReel) muted.add(w.ambientReel.video)
      for (const v of w.moreVideos ?? []) (v.withSound ? people : muted).add(v.video)
    }
    const walk = async (dir: string): Promise<string[]> => {
      let out: string[] = []
      let entries: import('fs').Dirent[] = []
      try { entries = await fs.readdir(dir, { withFileTypes: true }) } catch { return out }
      for (const e of entries) {
        const full = path.join(dir, e.name)
        if (e.isDirectory()) out = out.concat(await walk(full))
        else out.push(full)
      }
      return out
    }
    const files = [...(await walk(path.join(pub, 'work'))), ...(await walk(path.join(pub, 'logos')))]
    const posters = new Set(files.filter(f => /poster\.(jpg|jpeg|webp)$/i.test(f)))
    for (const f of files) {
      if (posters.has(f)) continue
      const src = '/' + path.relative(pub, f).split(path.sep).join('/')
      const mime = mimeForFile(f)
      if (!/^(image|video)\//.test(mime) || known.has(src)) continue
      const kind = mime.startsWith('video') ? 'video' : 'image'
      const st = await fs.stat(f)
      const posterPath = [...posters].find(p => path.dirname(p) === path.dirname(f))
      const parts = src.split('/')
      await store.insert(MEDIA, {
        kind, src, name: parts.slice(2).join('/') || parts.at(-1), mime, bytes: st.size,
        poster: kind === 'video' && posterPath ? '/' + path.relative(pub, posterPath).split(path.sep).join('/') : undefined,
        people: kind === 'video' ? people.has(src) || KNOWN_PEOPLE.has(src) || (!muted.has(src) && undefined) : undefined,
        tags: [parts[1] === 'logos' ? 'شعارات' : parts[2]].filter(Boolean),
        source: 'site',
      })
    }
    await store.upsert('_site', 'media-index', { done: true })
    await applyPeopleCorrections()
    await indexPortfolio()
  })().finally(() => { indexing = null })
  return indexing
}

export async function streamFile(full: string, range: string | null) {
  const st = await fs.stat(full)
  const size = st.size
  const m = range ? /^bytes=(\d*)-(\d*)$/.exec(range) : null
  if (m && (m[1] || m[2])) {
    let start = m[1] ? Number(m[1]) : size - Number(m[2])
    let end = m[1] && m[2] ? Number(m[2]) : size - 1
    if (!m[1]) end = size - 1
    start = Math.max(0, start); end = Math.min(end, size - 1)
    if (start > end) return { status: 416 as const, size }
    return { status: 206 as const, size, start, end, stream: createReadStream(full, { start, end }) }
  }
  return { status: 200 as const, size, start: 0, end: size - 1, stream: createReadStream(full) }
}
