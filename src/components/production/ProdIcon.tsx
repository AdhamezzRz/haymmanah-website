/** Line icons for production services (24px grid, currentColor). */
const PATHS: Record<string, React.ReactNode> = {
  ad: <><rect x="3" y="5" width="18" height="12" rx="2" /><path d="M10 9l4 2-4 2z" /><path d="M8 21h8M12 17v4" /></>,
  camera: <><path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z" /><circle cx="12" cy="13" r="3.5" /></>,
  reels: <><rect x="7" y="2.5" width="10" height="19" rx="2" /><path d="M11 9.5l3 2-3 2z" /><path d="M10 5h4" /></>,
  motion: <><circle cx="7" cy="12" r="3" /><path d="M10 12c3-6 7-6 11-4M10 12c3 6 7 6 11 4" /></>,
  podcast: <><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M9 21h6" /></>,
  event: <><path d="M4 20l3-9 6 6-9 3z" /><path d="M13 6l1-3M18 10l3-1M16 7l3-3M9.5 13.5l2 2" /></>,
  people: <><circle cx="9" cy="8" r="3" /><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6" /><circle cx="17" cy="9" r="2.4" /><path d="M16 14.2c2.8.3 5 2.6 5 5.8" /></>,
  script: <><path d="M6 3h9l4 4v14H6z" /><path d="M15 3v4h4M9 11h7M9 15h7M9 19h4" /></>,
}

export function ProdIcon({ name, size = 28 }: { name: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {PATHS[name] ?? PATHS.camera}
    </svg>
  )
}
