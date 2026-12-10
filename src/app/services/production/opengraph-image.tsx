import { ImageResponse } from 'next/og'
import { getProductionPage } from '@/lib/site-content'
import { packagePrice } from '@/lib/production'
import { loadOgFont } from '@/lib/ogFont'

export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'
export const dynamic = 'force-dynamic'

export default async function Image() {
  const p = await getProductionPage()
  const fontData = await loadOgFont('700')
  const pkgs = (p?.packages.items ?? []).filter(x => !x.custom).slice(0, 3)

  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: 80, background: 'linear-gradient(135deg, #14173A 0%, #2E3373 120%)', fontFamily: 'Almarai', direction: 'rtl', textAlign: 'right', position: 'relative' }}>
        {/* viewfinder corners */}
        <div style={{ position: 'absolute', top: 36, left: 36, width: 48, height: 48, borderTop: '3px solid #8CA6E5', borderLeft: '3px solid #8CA6E5', display: 'flex' }} />
        <div style={{ position: 'absolute', top: 36, right: 36, width: 48, height: 48, borderTop: '3px solid #8CA6E5', borderRight: '3px solid #8CA6E5', display: 'flex' }} />
        <div style={{ position: 'absolute', bottom: 36, left: 36, width: 48, height: 48, borderBottom: '3px solid #8CA6E5', borderLeft: '3px solid #8CA6E5', display: 'flex' }} />
        <div style={{ position: 'absolute', bottom: 36, right: 36, width: 48, height: 48, borderBottom: '3px solid #8CA6E5', borderRight: '3px solid #8CA6E5', display: 'flex' }} />

        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <div style={{ width: 14, height: 14, borderRadius: 999, background: '#ff3b30', display: 'flex' }} />
          <span style={{ fontSize: 28, color: '#8CA6E5', letterSpacing: 4 }}>هيمنة — قسم الإنتاج</span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <span style={{ fontSize: 64, color: '#EBF4FB', lineHeight: 1.15 }}>{p?.hero.title ?? 'محتوى مصوّر'}</span>
          <span style={{ fontSize: 52, color: '#8CA6E5', lineHeight: 1.15 }}>{p?.hero.highlight ?? 'بمعايير إنتاج احترافية'}</span>
        </div>

        <div style={{ display: 'flex', gap: 24 }}>
          {pkgs.map(x => {
            const pr = packagePrice(x)
            return (
              <div key={x.id} style={{ display: 'flex', flexDirection: 'column', gap: 4, padding: '18px 26px', borderRadius: 16, border: '2px solid rgba(140,166,229,0.4)', background: x.featured ? 'rgba(140,166,229,0.16)' : 'transparent' }}>
                <span style={{ fontSize: 24, color: '#9AACD6' }}>{x.name}</span>
                <span style={{ fontSize: 34, color: '#EBF4FB' }}>{`${pr.prefix ? pr.prefix + ' ' : ''}${pr.main}`}</span>
              </div>
            )
          })}
        </div>
      </div>
    ),
    { ...size, fonts: [{ name: 'Almarai', data: fontData, style: 'normal', weight: 700 }] }
  )
}
