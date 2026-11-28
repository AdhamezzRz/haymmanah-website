import type { Metadata } from 'next'
import '../portal.css'
import { PortalThemeScript } from '@/components/portal/Theme'

export const metadata: Metadata = {
  title: { absolute: 'الدخول — نظام هيمنة' },
  robots: { index: false, follow: false },
}

export default function PortalAuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <PortalThemeScript />
      <div className="portal pt-auth" dir="rtl" style={{ display: 'grid' }}>{children}</div>
    </>
  )
}
