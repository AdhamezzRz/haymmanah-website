'use client'

import { useEffect, useState } from 'react'
import { Icon } from './Icon'

/**
 * Portal colour theme. Light is the default; dark is a per-device choice kept
 * in localStorage and applied as html[data-pt-theme="dark"] (separate from the
 * marketing site's own theme so the two never fight).
 */
export const PORTAL_THEME_KEY = 'hm-portal-theme'

/** Inline, render-blocking: sets the attribute before the portal paints, so dark users never see a white flash. */
export const portalThemeScript = `(function(){try{var t=localStorage.getItem('${PORTAL_THEME_KEY}');document.documentElement.setAttribute('data-pt-theme',t==='dark'?'dark':'light')}catch(e){}})();`

export function PortalThemeScript() {
  return <script dangerouslySetInnerHTML={{ __html: portalThemeScript }} />
}

export function ThemeSwitch({ withLabel }: { withLabel?: boolean }) {
  const [dark, setDark] = useState(false)
  useEffect(() => { setDark(document.documentElement.getAttribute('data-pt-theme') === 'dark') }, [])

  const toggle = () => {
    const next = !dark
    setDark(next)
    document.documentElement.setAttribute('data-pt-theme', next ? 'dark' : 'light')
    try { localStorage.setItem(PORTAL_THEME_KEY, next ? 'dark' : 'light') } catch { /* private mode: still switches for this visit */ }
  }

  const label = dark ? 'الوضع الفاتح' : 'الوضع الداكن'
  return (
    <button type="button" className={withLabel ? 'pt-btn pt-btn-ghost' : 'pt-btn pt-btn-ghost pt-btn-icon'} onClick={toggle} title={label} aria-label={label} aria-pressed={dark}>
      <Icon name={dark ? 'sun' : 'moon'} />{withLabel && <span>{label}</span>}
    </button>
  )
}
