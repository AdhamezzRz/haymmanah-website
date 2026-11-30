'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Icon } from '../Icon'
import { Spinner, useToast, useConfirm } from '../ui'
import { useRecords, invalidate } from '../data'
import { fmtCur } from './AdsUi'
import type { BaseRecord } from '@/portal/schema'

interface Listing { externalId: string; name: string; currency: string; status: string; statusLabel: string; business: string | null; amountSpent: number | null; trackedId: string | null; client: string | null }
interface Conn { connected: boolean; source: 'env' | 'portal' | null; userName: string | null; connectedAt: string | null; connectedBy: string | null }

const norm = (s: string) => s.toLowerCase().replace(/[ً-ٟ]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/(تجريبي|meta|ads|ad account|حساب|اعلانات|إعلانات|\(|\)|-|_|\|)/g, ' ').replace(/\s+/g, ' ').trim()

/** Best-guess client for an ad account by name overlap. */
function suggest(acct: string, clients: BaseRecord[]): string {
  const a = norm(acct)
  let best = '', score = 0
  for (const c of clients) {
    for (const n of [String(c.name ?? ''), String(c.brandEn ?? '')].map(norm).filter(x => x.length >= 3)) {
      const words = n.split(' ').filter(w => w.length >= 3)
      const hit = a.includes(n) ? 10 : words.filter(w => a.includes(w)).length
      if (hit > score) { score = hit; best = c.id }
    }
  }
  return score > 0 ? best : ''
}

export function MetaConnect({ initial }: { initial: Conn }) {
  const router = useRouter()
  const toast = useToast()
  const { confirm, confirmNode } = useConfirm()
  const [conn, setConn] = useState<Conn>(initial)
  const [token, setToken] = useState('')
  const [editing, setEditing] = useState(!initial.connected)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [list, setList] = useState<Listing[] | null>(null)
  const [listErr, setListErr] = useState<string | null>(null)
  const [pick, setPick] = useState<Record<string, { on: boolean; client: string }>>({})
  const { rows: clients } = useRecords('clients')

  const loadList = async () => {
    setListErr(null); setList(null)
    try {
      const res = await fetch('/api/portal/ads/available', { cache: 'no-store' })
      const body = await res.json()
      if (!res.ok) throw new Error(body.error ?? 'تعذّر جلب الحسابات')
      setList(body.accounts)
    } catch (e) { setListErr((e as Error).message) }
  }
  useEffect(() => { if (conn.connected) loadList() }, [conn.connected])

  // pre-fill selections once both lists are here
  useEffect(() => {
    if (!list || !clients) return
    setPick(prev => {
      const next = { ...prev }
      for (const a of list) if (!next[a.externalId]) next[a.externalId] = { on: !!a.trackedId, client: a.client ?? suggest(a.name, clients) }
      return next
    })
  }, [list, clients])

  const connect = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true); setErr(null)
    try {
      const res = await fetch('/api/portal/ads/connect', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token }) })
      const body = await res.json()
      if (!res.ok) throw new Error(body.error ?? 'تعذّر الربط')
      setToken(''); setEditing(false)
      setConn({ connected: true, source: 'portal', userName: body.userName, connectedAt: new Date().toISOString(), connectedBy: null })
      toast(`تم الربط — وجدنا ${body.accounts.length} حساب إعلاني`, 'success')
    } catch (e2) { setErr((e2 as Error).message) } finally { setBusy(false) }
  }

  const disconnect = async () => {
    if (!(await confirm('فصل الربط مع Meta؟ ستتوقف الأرقام الحية حتى تربطه مرة أخرى. الحسابات وإعداداتها تبقى محفوظة.'))) return
    await fetch('/api/portal/ads/connect', { method: 'DELETE' })
    setConn({ connected: false, source: null, userName: null, connectedAt: null, connectedBy: null }); setEditing(true); setList(null)
    toast('تم فصل الربط', 'success')
  }

  const chosen = useMemo(() => (list ?? []).filter(a => pick[a.externalId]?.on), [list, pick])
  const save = async () => {
    setBusy(true)
    try {
      const res = await fetch('/api/portal/ads/link', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ items: chosen.map(a => ({ externalId: a.externalId, name: a.name, client: pick[a.externalId]?.client || null })) }) })
      const body = await res.json()
      if (!res.ok) throw new Error(body.error ?? 'تعذّر الحفظ')
      invalidate('adaccounts')
      toast(`تم ربط ${body.linked} حساب — جارٍ فتح الأداء`, 'success')
      router.push('/portal/ads')
    } catch (e) { toast((e as Error).message, 'error') } finally { setBusy(false) }
  }

  const set = (id: string, patch: Partial<{ on: boolean; client: string }>) => setPick(p => ({ ...p, [id]: { on: p[id]?.on ?? false, client: p[id]?.client ?? '', ...patch } }))
  const allOn = !!list?.length && list.every(a => pick[a.externalId]?.on)

  return (
    <div className="ad-connect">
      <Link href="/portal/ads" className="ad-back"><Icon name="chevronRight" size={16} /> أداء الإعلانات</Link>
      <div className="pt-page-head">
        <div>
          <div className="pt-eyebrow">الإعلانات والأداء</div>
          <h1 className="pt-h1">ربط Meta Business</h1>
          <p className="pt-lead">نقرأ الأرقام فقط — لا نستطيع تعديل أو إيقاف أو إنشاء أي إعلان. المفتاح يُحفظ مشفّراً على خادمكم ولا يظهر لأحد بعد الحفظ.</p>
        </div>
      </div>

      <section className="pt-card">
        <header className="pt-card-head">
          <h3 className="pt-card-title"><Icon name="key" size={16} /> ١ · مفتاح الوصول</h3>
          {conn.connected && <span className="ad-conn" data-on="true"><i className="pt-dot" style={{ background: 'var(--pt-ok)' }} /> متصل{conn.userName ? ` باسم «${conn.userName}»` : ''}</span>}
        </header>
        <div className="pt-card-pad" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {conn.source === 'env' ? (
            <p className="pt-muted" style={{ margin: 0 }}>المفتاح مضبوط من متغيرات البيئة على الخادم (META_ACCESS_TOKEN). لتغييره عدّله من إعدادات تطبيق Node.js في Hostinger.</p>
          ) : !editing ? (
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              <button type="button" className="pt-btn" onClick={() => setEditing(true)}><Icon name="refresh" /> استبدال المفتاح</button>
              <button type="button" className="pt-btn pt-btn-danger" onClick={disconnect}>فصل الربط</button>
            </div>
          ) : (
            <>
              <details className="pt-howto" open={!conn.connected} style={{ marginBottom: 0 }}>
                <summary><Icon name="guide" size={15} /> كيف أحصل على المفتاح؟ (مرة واحدة، ٥ دقائق)</summary>
                <div className="pt-howto-body">
                  <ol className="ad-steps">
                    <li><b>تطبيق Meta للأعمال</b> — من <a href="https://developers.facebook.com/apps" target="_blank" rel="noopener noreferrer">developers.facebook.com/apps</a> اضغط «إنشاء تطبيق»، اختر النوع <b>Business</b>، واربطه بحساب أعمال هيمنة. (إذا عندكم تطبيق سابق تخطّ هذه الخطوة.)</li>
                    <li><b>مستخدم نظام</b> — افتح <a href="https://business.facebook.com/settings/system-users" target="_blank" rel="noopener noreferrer">إعدادات الأعمال ← مستخدمو النظام</a> ← «إضافة»، سمّه مثلاً <code dir="ltr">himna-portal</code> بدور «مسؤول».</li>
                    <li><b>أسند الحسابات</b> — على مستخدم النظام: «إضافة أصول» ← «الحسابات الإعلانية» ← حدّد حسابات العملاء ← صلاحية <b>«عرض الأداء»</b> تكفي.</li>
                    <li><b>أنشئ الرمز</b> — «إنشاء رمز جديد» ← اختر التطبيق ← انتهاء الصلاحية <b>«أبداً»</b> ← فعّل <code dir="ltr">ads_read</code> و<code dir="ltr">business_management</code> ← انسخ الرمز.</li>
                    <li><b>ألصقه بالأسفل</b> واضغط «تحقق واربط». لما تضيفون عميلاً جديداً لاحقاً: أسند حسابه لنفس مستخدم النظام فقط — بدون مفتاح جديد.</li>
                  </ol>
                </div>
              </details>
              <form onSubmit={connect} style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                <label className="pt-field">
                  <span className="pt-label">مفتاح الوصول (System User Token)</span>
                  <textarea className="pt-textarea ad-token" dir="ltr" value={token} onChange={e => setToken(e.target.value)} placeholder="EAAG…" rows={3} required autoComplete="off" spellCheck={false} />
                </label>
                {err && <div className="pt-banner" role="alert" style={{ marginBottom: 0 }}><Icon name="alert" /> {err}</div>}
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <button type="submit" className="pt-btn pt-btn-primary" disabled={busy || token.trim().length < 40}>{busy ? <Spinner /> : <Icon name="check" />} تحقق واربط</button>
                  {conn.connected && <button type="button" className="pt-btn pt-btn-ghost" onClick={() => { setEditing(false); setErr(null) }}>إلغاء</button>}
                </div>
              </form>
            </>
          )}
        </div>
      </section>

      {conn.connected && (
        <section className="pt-card">
          <header className="pt-card-head">
            <h3 className="pt-card-title"><Icon name="link" size={16} /> ٢ · اختر الحسابات واربطها بالعملاء</h3>
            <button type="button" className="pt-btn pt-btn-ghost pt-btn-sm" onClick={loadList}><Icon name="refresh" size={14} /> إعادة التحميل</button>
          </header>
          {listErr ? <div className="pt-card-pad"><div className="pt-banner" role="alert" style={{ marginBottom: 0 }}><Icon name="alert" /> {listErr}</div></div>
            : !list ? <div className="pt-empty"><Spinner size={24} /> جارٍ جلب الحسابات من Meta…</div>
            : list.length === 0 ? <div className="pt-empty">المفتاح لا يرى أي حساب إعلاني بعد. أسند الحسابات لمستخدم النظام (الخطوة ٣) ثم اضغط «إعادة التحميل».</div>
            : (
              <>
                <div className="pt-table-wrap" style={{ border: 0, borderRadius: 0, boxShadow: 'none' }}>
                  <table className="pt-table">
                    <thead><tr>
                      <th style={{ width: 44, cursor: 'default' }}><input type="checkbox" aria-label="تحديد الكل" checked={allOn} onChange={e => list.forEach(a => set(a.externalId, { on: e.target.checked }))} /></th>
                      <th style={{ cursor: 'default' }}>الحساب الإعلاني</th>
                      <th style={{ cursor: 'default' }}>العميل في النظام</th>
                      <th style={{ cursor: 'default' }}>الحالة</th>
                      <th style={{ cursor: 'default' }}>الصرف الكلي</th>
                    </tr></thead>
                    <tbody>
                      {list.map(a => {
                        const p = pick[a.externalId]
                        return (
                          <tr key={a.externalId} style={{ cursor: 'default' }} data-on={p?.on}>
                            <td><input type="checkbox" aria-label={`تحديد ${a.name}`} checked={!!p?.on} onChange={e => set(a.externalId, { on: e.target.checked })} /></td>
                            <td>
                              <div className="pt-title-cell">{a.name}</div>
                              <div className="pt-sub-cell" dir="ltr" style={{ textAlign: 'end' }}>act_{a.externalId}{a.business ? ` · ${a.business}` : ''}{a.trackedId ? ' · مربوط' : ''}</div>
                            </td>
                            <td style={{ minWidth: 200 }}>
                              <select className="pt-select" value={p?.client ?? ''} onChange={e => set(a.externalId, { client: e.target.value, on: true })} aria-label={`عميل ${a.name}`}>
                                <option value="">— بدون عميل —</option>
                                {(clients ?? []).map(c => <option key={c.id} value={c.id}>{String(c.name)}</option>)}
                              </select>
                            </td>
                            <td><span className="ad-status" data-status={a.status}><i className="pt-dot" />{a.statusLabel}</span></td>
                            <td className="pt-num">{fmtCur(a.amountSpent, a.currency, true)}</td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
                <footer className="ad-connect-foot">
                  <span className="pt-muted">اخترت {chosen.length} من {list.length} · اقترحنا العميل تلقائياً من تشابه الأسماء — راجعه قبل الحفظ.</span>
                  <button type="button" className="pt-btn pt-btn-primary" onClick={save} disabled={busy || chosen.length === 0}>{busy ? <Spinner /> : <Icon name="check" />} احفظ واعرض الأداء</button>
                </footer>
              </>
            )}
        </section>
      )}
      {confirmNode}
    </div>
  )
}
