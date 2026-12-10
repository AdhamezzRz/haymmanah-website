'use client'

/**
 * Rendered on content pages only while draft mode is on (the studio's live
 * preview). Inside the studio's preview frame it listens for "refresh" pings
 * after each autosave and re-renders in place, keeping the scroll position.
 * Opened directly in a tab it shows a small bar so nobody mistakes a draft for
 * the live site.
 */
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'

export function DraftBridge() {
  const router = useRouter()
  const [framed, setFramed] = useState(true)

  useEffect(() => {
    setFramed(window.self !== window.top)
    const onMsg = (e: MessageEvent) => {
      if (e.origin !== window.location.origin) return
      const d = e.data as { type?: string; path?: string; id?: string } | null
      if (d?.type === 'hm-studio-refresh') router.refresh()
      if (d?.type === 'hm-studio-scroll' && d.id && /^[\w-]+$/.test(d.id)) {
        const el = document.getElementById(d.id)
        if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 80, behavior: 'smooth' })
      }
      if (d?.type === 'hm-studio-goto' && d.path && d.path !== window.location.pathname) router.replace(d.path, { scroll: false })
    }
    window.addEventListener('message', onMsg)
    window.parent?.postMessage({ type: 'hm-preview-ready', path: window.location.pathname }, window.location.origin)
    return () => window.removeEventListener('message', onMsg)
  }, [router])

  if (framed) return null
  return (
    <div
      dir="rtl"
      style={{
        position: 'fixed', insetInline: 0, bottom: 16, zIndex: 9999, display: 'flex', justifyContent: 'center', pointerEvents: 'none',
      }}
    >
      <div style={{
        pointerEvents: 'auto', display: 'flex', alignItems: 'center', gap: 12, padding: '10px 16px', borderRadius: 999,
        background: '#141A3A', color: '#F3ECDA', fontFamily: 'var(--font-role-heading)', fontSize: 14,
        boxShadow: '0 12px 40px rgba(0,0,0,0.35)', border: '1px solid rgba(201,161,74,0.5)',
      }}>
        <span style={{ width: 8, height: 8, borderRadius: 99, background: '#D98E04' }} />
        تشاهد المسودة — الزوار يرون النسخة المنشورة
        <a href={`/api/studio/preview?exit=1&to=${encodeURIComponent(typeof window !== 'undefined' ? window.location.pathname : '/')}`} style={{ color: '#ECD08A', textDecoration: 'underline' }}>
          خروج من المعاينة
        </a>
      </div>
    </div>
  )
}
