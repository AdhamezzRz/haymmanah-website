import { json, fail, readBody } from '@/portal/api'
import { logActivity, store } from '@/portal/store'
import { studioUser } from '@/portal/studio/http'
import { MEDIA, LIMITS, MIME_EXT, CHUNK_MAX, listMedia, mediaUsage, startUpload, appendChunk, finishUpload, savePoster } from '@/portal/studio/media'
import { ensureSeeded } from '@/portal/studio/docs'
import { enrichPatch } from '@/portal/studio/mediaPatch'

export const dynamic = 'force-dynamic'

export async function GET() {
  const auth = await studioUser()
  if ('response' in auth) return auth.response
  await ensureSeeded()
  const [items, usage] = await Promise.all([listMedia(), mediaUsage()])
  return json({
    items: items.map(m => ({ ...m, usage: [...(usage.get(m.src) ?? []), ...(m.poster ? usage.get(m.poster) ?? [] : [])] })),
    bytes: items.reduce((n, m) => n + (m.source === 'upload' ? m.bytes ?? 0 : 0), 0),
  })
}

/** { op: 'start', name, mime, bytes } → { id, chunk } · { op: 'finish', id, meta } → { item } */
export async function POST(req: Request) {
  const auth = await studioUser()
  if ('response' in auth) return auth.response
  const { user } = auth
  const body = await readBody(req)

  if (body.op === 'start') {
    const mime = String(body.mime ?? '')
    const bytes = Number(body.bytes)
    if (!MIME_EXT[mime]) return fail('نوع الملف غير مدعوم — الصور: JPG/PNG/WebP/GIF/AVIF، الفيديو: MP4/MOV/WebM')
    const kind = mime.startsWith('video/') ? 'video' : 'image'
    if (!Number.isFinite(bytes) || bytes <= 0) return fail('الملف فارغ')
    if (bytes > LIMITS[kind]) return fail(kind === 'video' ? 'الفيديو أكبر من ٧٠٠ م.ب — صدّره بدقة 1080p' : 'الصورة أكبر من ٣٠ م.ب')
    const id = await startUpload({ name: String(body.name ?? 'file').slice(0, 160), mime, kind, bytes, userId: user.id })
    return json({ id, chunk: CHUNK_MAX - 1024 * 1024 })
  }

  if (body.op === 'finish') {
    const done = await finishUpload(String(body.id ?? ''))
    if (typeof done === 'string') return fail(done)
    const meta = (body.meta && typeof body.meta === 'object' ? body.meta : {}) as Record<string, unknown>
    const poster = typeof meta.poster === 'string' ? await savePoster(done.src, meta.poster) : null
    const rec = await store.insert(MEDIA, {
      kind: done.session.kind,
      src: done.src,
      poster: poster ?? undefined,
      name: done.session.name,
      mime: done.session.mime,
      bytes: done.bytes,
      source: 'upload',
      uploadedBy: user.name,
      ...enrichPatch(meta, true),
    })
    await logActivity({ userId: user.id, userName: user.name, module: 'studio', recordId: rec.id, recordTitle: done.session.name, action: 'create', summary: done.session.kind === 'video' ? 'رفع فيديو' : 'رفع صورة' })
    return json({ item: rec })
  }
  return fail('طلب غير معروف')
}

/** Raw chunk body: PUT ?id=…&offset=… */
export async function PUT(req: Request) {
  const auth = await studioUser()
  if ('response' in auth) return auth.response
  const url = new URL(req.url)
  const id = url.searchParams.get('id') ?? ''
  const offset = Number(url.searchParams.get('offset'))
  const buf = new Uint8Array(await req.arrayBuffer())
  if (!buf.byteLength || buf.byteLength > CHUNK_MAX) return fail('حجم الجزء غير صالح')
  const r = await appendChunk(id, offset, buf)
  if (typeof r === 'string') {
    if (r.startsWith('offset:')) return fail('resume', 409, { offset: Number(r.slice(7)) })
    return fail(r)
  }
  return json({ received: r })
}
