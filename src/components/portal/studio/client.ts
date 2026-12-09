'use client'

/** Studio data layer: fetch helper + a shared media-library cache. */
import { useEffect, useSyncExternalStore } from 'react'
import type { MediaItem, MediaUsage } from '@/portal/studio/shared'

export type LibItem = MediaItem & { usage: MediaUsage[] }

export class StudioError extends Error {
  status: number
  body: Record<string, unknown>
  constructor(msg: string, status: number, body: Record<string, unknown>) { super(msg); this.status = status; this.body = body }
}

export async function sapi<T = unknown>(path: string, init?: RequestInit & { json?: unknown }): Promise<T> {
  const { json, ...rest } = init ?? {}
  const res = await fetch(`/api/studio${path}`, {
    ...rest,
    cache: 'no-store',
    headers: json !== undefined ? { 'Content-Type': 'application/json', ...(rest.headers ?? {}) } : rest.headers,
    body: json !== undefined ? JSON.stringify(json) : rest.body,
  })
  const body = (await res.json().catch(() => ({}))) as Record<string, unknown>
  if (!res.ok) {
    if (res.status === 401) window.location.href = '/portal/login'
    throw new StudioError(String(body.error ?? 'حدث خطأ غير متوقع'), res.status, body)
  }
  return body as T
}

/* ── Media cache ───────────────────────────────────────────────────── */

let items: LibItem[] | null = null
let bytes = 0
let loading: Promise<void> | null = null
const subs = new Set<() => void>()
const emit = () => subs.forEach(f => f())

export function reloadMedia(): Promise<void> {
  loading ??= sapi<{ items: LibItem[]; bytes: number }>('/media')
    .then(r => { items = r.items; bytes = r.bytes; emit() })
    .finally(() => { loading = null })
  return loading
}

export function addMedia(item: MediaItem) {
  items = [{ ...item, usage: [] }, ...(items ?? [])]
  bytes += item.bytes ?? 0
  emit()
}

export function patchLocal(id: string, patch: Partial<MediaItem>) {
  if (!items) return
  items = items.map(m => (m.id === id ? { ...m, ...patch } : m))
  emit()
}

export function removeLocal(id: string) {
  if (!items) return
  items = items.filter(m => m.id !== id)
  emit()
}

export async function patchMedia(id: string, patch: Partial<MediaItem> & { recolor?: boolean }) {
  patchLocal(id, patch)
  const r = await sapi<{ item: MediaItem }>(`/media/${id}`, { method: 'PATCH', json: patch })
  patchLocal(id, r.item)
  return r.item
}

const snapshot = () => items
export function useMedia(): { items: LibItem[] | null; bytes: number; bySrc: Map<string, LibItem> } {
  const list = useSyncExternalStore(cb => { subs.add(cb); return () => subs.delete(cb) }, snapshot, () => null)
  useEffect(() => { if (!items) void reloadMedia() }, [])
  return { items: list, bytes, bySrc: bySrcMemo(list) }
}

let memoFor: LibItem[] | null = null
let memo = new Map<string, LibItem>()
function bySrcMemo(list: LibItem[] | null) {
  if (list !== memoFor) {
    memoFor = list
    memo = new Map()
    for (const m of list ?? []) { memo.set(m.src, m); if (m.poster) memo.set(m.poster, m) }
  }
  return memo
}

/** A resized thumbnail through Next's image optimiser (allowed widths: 128, 256, 384, 640, 828, 1200). */
export function thumb(src: string | undefined, w: 128 | 256 | 384 | 640 | 828 | 1200 = 384): string {
  if (!src) return ''
  if (src.endsWith('.gif')) return src
  return `/_next/image?url=${encodeURIComponent(src)}&w=${w}&q=75`
}

export const focalCss = (m?: { focal?: { x: number; y: number } } | null) => (m?.focal ? `${m.focal.x}% ${m.focal.y}%` : undefined)
