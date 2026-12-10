/**
 * Public: a visitor's production-package request. Stored as a record in the
 * portal's «طلبات الموقع» module (staff get an alert), optionally emailed.
 * Only answers that match the published form's options are kept.
 */
import { json, fail, readBody, clientIp } from '@/portal/api'
import { store, logActivity } from '@/portal/store'
import { getProductionPage } from '@/lib/site-content'
import { productionSeed } from '@/lib/production'

export const dynamic = 'force-dynamic'

const hits = new Map<string, number[]>()
function limited(ip: string): boolean {
  const now = Date.now()
  const recent = (hits.get(ip) ?? []).filter(t => now - t < 10 * 60e3)
  recent.push(now)
  hits.set(ip, recent)
  if (hits.size > 5000) hits.clear()
  return recent.length > 5
}

const str = (v: unknown, max = 200) => (typeof v === 'string' ? v.trim().slice(0, max) : '')
const pick = (v: unknown, options: string[]) => { const s = str(v, 120); return options.includes(s) ? s : '' }

/** Saudi mobiles to +9665XXXXXXXX; anything else kept as digits with a leading +. */
function normalizePhone(raw: string): string {
  const d = raw.replace(/[٠-٩]/g, c => String('٠١٢٣٤٥٦٧٨٩'.indexOf(c))).replace(/[^\d+]/g, '').replace(/^00/, '+')
  const digits = d.replace(/\D/g, '')
  if (/^05\d{8}$/.test(digits)) return `+966${digits.slice(1)}`
  if (/^5\d{8}$/.test(digits)) return `+966${digits}`
  if (/^9665\d{8}$/.test(digits)) return `+${digits}`
  return digits.length >= 8 ? `+${digits}` : ''
}

const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)

async function notify(rec: Record<string, unknown>) {
  const key = process.env.RESEND_API_KEY
  if (!key) return
  const rows = Object.entries({
    الاسم: rec.name, الشركة: rec.company, الجوال: rec.phone, البريد: rec.email, الباقة: rec.package, القطاع: rec.sector,
    'ما يحتاجه': (rec.services as string[]).join('، '), الميزانية: rec.budget, 'متى يبدأ': rec.startWhen, التفاصيل: rec.details,
  }).filter(([, v]) => v).map(([k, v]) => `<tr><td style="padding:8px;font-weight:bold;white-space:nowrap">${k}</td><td style="padding:8px">${esc(String(v)).replace(/\n/g, '<br>')}</td></tr>`).join('')
  try {
    await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: 'هيمنة — الموقع <onboarding@resend.dev>',
        to: [process.env.INQUIRY_EMAIL || 'haymannah@gmail.com'],
        subject: `طلب إنتاج جديد: ${String(rec.name)}${rec.company ? ` — ${String(rec.company)}` : ''}`,
        html: `<div dir="rtl" style="font-family:Arial,sans-serif"><h2>طلب جديد من صفحة الإنتاج</h2><table>${rows}</table></div>`,
      }),
    })
  } catch { /* the record is already saved; email is a convenience */ }
}

export async function POST(req: Request) {
  const b = await readBody(req)
  // Bots fill the hidden field and submit instantly; pretend success so they move on.
  if (str(b.website) || Number(b.elapsed) < 2500) return json({ ok: true })
  if (limited(clientIp(req))) return fail('أرسلت عدة طلبات خلال دقائق — حاول بعد قليل أو تواصل معنا واتساب.', 429)

  const page = (await getProductionPage()) ?? productionSeed
  const f = page.form
  const name = str(b.name, 100), company = str(b.company, 120), email = str(b.email, 120).toLowerCase()
  const phone = normalizePhone(str(b.phone, 30))
  const details = str(b.details, 4000)
  const errors: Record<string, string> = {}
  if (name.length < 2) errors.name = 'اكتب اسمك'
  if (!company) errors.company = 'اكتب اسم الشركة أو العلامة'
  if (!phone) errors.phone = 'رقم الجوال غير صحيح — مثال: 05XXXXXXXX'
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = 'البريد الإلكتروني غير صحيح'
  if (!pick(b.sector, f.sectors)) errors.sector = 'اختر القطاع'
  if (details.length < 10) errors.details = 'صف مشروعك في سطر أو سطرين على الأقل'
  if (b.consent !== true) errors.consent = 'نحتاج موافقتك على التواصل معك بخصوص الطلب'
  if (Object.keys(errors).length) return fail('راجع الحقول المعلّمة', 422, { errors })

  const pkg = (page.packages.items ?? []).find(p => p.id === str(b.package, 40))
  const services = (Array.isArray(b.services) ? b.services : []).map(s => pick(s, f.services)).filter(Boolean)
  const methods = ['مكالمة', 'واتساب', 'بريد']
  const record = {
    name, company, phone, email,
    status: 'new',
    source: pkg && !pkg.custom ? 'production-package' : 'production-custom',
    package: pkg ? pkg.name : '',
    contactMethod: pick(b.contactMethod, methods),
    contactTime: pick(b.contactTime, f.contactTimes),
    sector: pick(b.sector, f.sectors),
    socials: str(b.socials, 600),
    hasIdentity: pick(b.hasIdentity, ['نعم', 'جزئياً', 'لا']),
    services,
    reels: pick(b.reels, f.reels),
    photos: pick(b.photos, f.photos),
    location: pick(b.location, f.locations),
    budget: pick(b.budget, f.budgets),
    contractType: pick(b.contractType, ['شهري', 'مشروع لمرة واحدة']),
    talent: pick(b.talent, ['نعم', 'لا', 'لم نحدد']),
    startWhen: pick(b.startWhen, f.starts),
    details,
    refLinks: str(b.refLinks, 1000),
    consentAt: new Date().toISOString(),
    page: '/services/production/custom',
  }
  const rec = await store.insert('inquiries', record)
  await logActivity({ userId: 'site', userName: 'الموقع', module: 'inquiries', recordId: rec.id, recordTitle: `${name}${company ? ` — ${company}` : ''}`, action: 'create', summary: pkg ? `حجز باقة ${pkg.name}` : 'طلب باقة مخصصة' })
  await notify(record)
  return json({ ok: true, ref: rec.id.slice(0, 6).toUpperCase(), whatsapp: page.contact.whatsapp })
}
