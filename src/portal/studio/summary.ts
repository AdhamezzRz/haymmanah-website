/** Compact list rows for studio documents (server only). */
import { checkDoc } from './seo'
import { docStatus, docTitle, docPath, type SiteDoc, type InsightData, type WorkData, type MediaItem } from './shared'

export type DocSummary = ReturnType<typeof summarize>

export function summarize(d: SiteDoc, media: Map<string, MediaItem>) {
  const report = checkDoc(d.kind, d.draft, media)
  const w = d.kind === 'work' ? (d.draft as WorkData) : null
  const cover = w?.media?.[0]
  return {
    id: d.id,
    kind: d.kind,
    title: docTitle(d.kind, d.draft),
    sub: w ? `${w.sector} · ${w.year}` : d.kind === 'page' ? 'صفحة ثابتة في الموقع' : (d.draft as InsightData).topic,
    slug: d.slug,
    draftSlug: d.draft.slug,
    livePath: d.live && !d.hidden ? docPath(d.kind, d.slug) : null,
    status: docStatus(d),
    order: d.order,
    cover: cover ?? null,
    coverColor: cover ? media.get(cover)?.color ?? null : null,
    coverFocal: cover ? media.get(cover)?.focal ?? null : null,
    color: w?.sectorColor ?? null,
    score: report.score,
    errors: report.errors.length,
    words: d.kind === 'insight' ? (d.draft as InsightData).wordCount : undefined,
    scheduledAt: d.scheduled?.at ?? null,
    review: d.reviewRequested ?? null,
    publishedAt: d.publishedAt ?? null,
    publishedBy: d.publishedBy ?? null,
    editedAt: d.editedAt ?? d.updatedAt,
    editedBy: d.editedBy ?? null,
  }
}

