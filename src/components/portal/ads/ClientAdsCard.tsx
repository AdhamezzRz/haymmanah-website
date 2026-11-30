'use client'

import Link from 'next/link'
import { Icon } from '../Icon'
import { RESULT_LABELS, type PortfolioReport } from '@/portal/ads/types'
import { useAdsData, Delta, HealthChip, Sparkline, fmtCur, fmtInt } from './AdsUi'

/** On a client's page: their ad accounts, last 30 days, at a glance. */
export function ClientAdsCard({ clientId }: { clientId: string }) {
  const { data, loading, error } = useAdsData<PortfolioReport>(`/api/portal/ads/portfolio?range=30d&client=${clientId}`)
  if (!loading && !error && data && data.rows.length === 0) return null
  return (
    <section className="pt-card">
      <div className="pt-card-head">
        <h3 className="pt-card-title"><Icon name="megaphone" size={16} /> الإعلانات — آخر ٣٠ يوم</h3>
      </div>
      <div className="pt-card-pad" style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
        {loading && !data ? <span className="pt-dim">جارٍ جلب الأرقام…</span> : error ? <span className="pt-dim">{error}</span> : data?.rows.map(r => (
          <Link key={r.account.id} href={`/portal/ads/${r.account.id}`} className="ad-mini">
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem', alignItems: 'center' }}>
              <strong style={{ fontSize: '0.9rem', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.account.name}</strong>
              <HealthChip tone={r.health} />
            </div>
            {r.error ? <span className="pt-dim" style={{ fontSize: '0.82rem' }}>{r.error}</span> : (
              <>
                <Sparkline values={r.dailySpend} height={32} label={`إنفاق ${r.account.name}`} />
                <div className="ad-mini-row">
                  <span>الإنفاق <b>{fmtCur(r.current.spend, r.account.currency, true)}</b> <Delta cur={r.current.spend} prev={r.previous.spend} neutral /></span>
                  <span>{RESULT_LABELS[r.resultKind].many} <b>{fmtInt(r.current.results)}</b> <Delta cur={r.current.results} prev={r.previous.results} /></span>
                </div>
              </>
            )}
          </Link>
        ))}
      </div>
    </section>
  )
}
