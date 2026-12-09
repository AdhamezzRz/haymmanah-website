/**
 * Article body → HTML, shared by the public article page and the studio's
 * live preview. The body is a small, forgiving Markdown subset written by the
 * team in the portal, so everything is HTML-escaped first and only these
 * constructs are turned into markup:
 *
 *   ## heading · ### sub-heading · **bold** · [text](https://… or /path)
 *   - bullet lines · > quote · ![alt](/m/…image) on its own line
 *   a line starting with a numeral ("١." / "1.") keeps the indented style
 *   single line breaks inside a paragraph are kept
 */

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;')

/** Only same-site paths and http(s) links survive; anything else (javascript:, data:) is dropped. */
export function safeHref(url: string): string | null {
  const u = url.trim()
  if (/^\/(?!\/)[^\s"'<>]*$/.test(u)) return u
  if (/^https?:\/\/[^\s"'<>]+$/i.test(u)) return u
  return null
}

const P = 'font-family:var(--font-role-body);font-size:var(--text-body);color:var(--muted);line-height:1.9'

function inline(raw: string): string {
  let t = esc(raw)
  t = t.replace(/\*\*(.+?)\*\*/g, '<strong style="color:var(--ivory)">$1</strong>')
  t = t.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_m, text: string, url: string) => {
    const href = safeHref(url.replace(/&amp;/g, '&'))
    if (!href) return text
    const ext = /^https?:/i.test(href)
    return `<a href="${esc(href)}" style="color:var(--gold);text-decoration:underline;text-underline-offset:4px"${ext ? ' target="_blank" rel="noopener noreferrer"' : ''}>${text}</a>`
  })
  return t.replace(/\n/g, '<br/>')
}

export function renderArticle(body: string): string {
  return body
    .replace(/\r\n/g, '\n')
    .split(/\n[ \t]*\n/)
    .map(b => b.trim())
    .filter(Boolean)
    .map(block => {
      if (block.startsWith('### ')) {
        return `<h3 style="font-family:var(--font-role-heading);font-size:1.2rem;color:var(--ivory);margin:2rem 0 0.75rem;line-height:1.4">${inline(block.slice(4))}</h3>`
      }
      if (block.startsWith('## ')) {
        return `<h2 style="font-family:var(--font-role-heading);font-size:var(--text-h3);color:var(--ivory);margin:2.5rem 0 1rem;line-height:1.3">${inline(block.slice(3))}</h2>`
      }
      const img = block.match(/^!\[([^\]]*)\]\(([^)\s]+)\)$/)
      if (img) {
        const src = safeHref(img[2])
        if (!src) return ''
        const alt = esc(img[1])
        return `<figure style="margin:2.25rem 0"><img src="${esc(src)}" alt="${alt}" loading="lazy" decoding="async" style="width:100%;height:auto;border-radius:6px;display:block"/>${alt ? `<figcaption style="font-family:var(--font-role-body);font-size:0.8125rem;color:var(--muted);opacity:0.8;margin-top:0.6rem;text-align:center">${alt}</figcaption>` : ''}</figure>`
      }
      const lines = block.split('\n')
      if (lines.every(l => /^>\s?/.test(l))) {
        return `<blockquote style="margin:2rem 0;padding:0.25rem 1.25rem;border-inline-start:3px solid var(--gold);font-family:var(--font-role-heading);font-size:1.15rem;color:var(--ivory);line-height:1.8">${inline(lines.map(l => l.replace(/^>\s?/, '')).join('\n'))}</blockquote>`
      }
      if (lines.every(l => /^[-•]\s+/.test(l))) {
        return `<ul style="${P};padding-inline-start:1.4rem;margin:0 0 1.25rem;list-style:disc">${lines.map(l => `<li style="margin-bottom:0.35rem">${inline(l.replace(/^[-•]\s+/, ''))}</li>`).join('')}</ul>`
      }
      if (/^[١٢٣٤٥٦٧٨٩\d]\d?\./.test(block)) {
        return `<p style="${P};padding-inline-start:1rem">${inline(block)}</p>`
      }
      return `<p style="${P}">${inline(block)}</p>`
    })
    .join('')
}

export interface ArticleStats {
  words: number
  readingTime: number
  headings: string[]
  images: { alt: string; src: string }[]
  links: { text: string; href: string }[]
  paragraphs: string[]
}

export function articleStats(body: string): ArticleStats {
  const text = body.replace(/!\[[^\]]*\]\([^)]*\)/g, ' ').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/[#>*•-]/g, ' ')
  const words = text.split(/\s+/).filter(w => /[\p{L}\p{N}]/u.test(w)).length
  const blocks = body.split(/\n[ \t]*\n/).map(b => b.trim()).filter(Boolean)
  return {
    words,
    readingTime: Math.max(1, Math.round(words / 200)),
    headings: blocks.filter(b => /^#{2,3} /.test(b)).map(b => b.replace(/^#{2,3} /, '')),
    images: [...body.matchAll(/!\[([^\]]*)\]\(([^)\s]+)\)/g)].map(m => ({ alt: m[1], src: m[2] })),
    links: [...body.matchAll(/(?<!!)\[([^\]]+)\]\(([^)\s]+)\)/g)].map(m => ({ text: m[1], href: m[2] })),
    paragraphs: blocks.filter(b => !/^(#{2,3} |!\[|>)/.test(b)),
  }
}
