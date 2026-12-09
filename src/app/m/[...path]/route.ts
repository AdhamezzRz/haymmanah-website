/**
 * Serves files uploaded through the website studio's media library.
 * Files are named by a random id and never overwritten, so they can be cached
 * forever. Range requests are honoured so videos seek and stream on iOS.
 */
import { Readable } from 'stream'
import { mediaFile, mimeForFile, streamFile } from '@/portal/studio/media'

export const dynamic = 'force-dynamic'

async function serve(req: Request, params: Promise<{ path: string[] }>, head: boolean) {
  const { path } = await params
  const full = mediaFile(path.join('/'))
  if (!full) return new Response('Not found', { status: 404 })
  let r
  try {
    r = await streamFile(full, req.headers.get('range'))
  } catch {
    return new Response('Not found', { status: 404 })
  }
  const base: Record<string, string> = {
    'Content-Type': mimeForFile(full),
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'public, max-age=31536000, immutable',
    'X-Content-Type-Options': 'nosniff',
  }
  if (r.status === 416) {
    return new Response(null, { status: 416, headers: { ...base, 'Content-Range': `bytes */${r.size}` } })
  }
  const headers = { ...base, 'Content-Length': String(r.end - r.start + 1) } as Record<string, string>
  if (r.status === 206) headers['Content-Range'] = `bytes ${r.start}-${r.end}/${r.size}`
  if (head) { r.stream.destroy(); return new Response(null, { status: r.status, headers }) }
  return new Response(Readable.toWeb(r.stream) as ReadableStream, { status: r.status, headers })
}

export function GET(req: Request, ctx: { params: Promise<{ path: string[] }> }) {
  return serve(req, ctx.params, false)
}

export function HEAD(req: Request, ctx: { params: Promise<{ path: string[] }> }) {
  return serve(req, ctx.params, true)
}
