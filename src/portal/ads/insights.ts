/**
 * The "what does this mean?" layer — turns numbers into short Arabic findings
 * an account manager can act on. Pure functions; every rule is a plain `if`
 * so the team can read and tune the thresholds here.
 */
import { delta, RESULT_LABELS, type AccountInfo, type CampaignRow, type DailyPoint, type Insight, type Metrics, type RangeInfo, type ResultKind, type Tone } from './types'
import { monthProgress } from './range'

const n0 = (v: number) => new Intl.NumberFormat('ar-SA-u-nu-latn', { maximumFractionDigits: 0 }).format(v)
const n1 = (v: number) => new Intl.NumberFormat('ar-SA-u-nu-latn', { maximumFractionDigits: 1 }).format(v)
const n2 = (v: number) => new Intl.NumberFormat('ar-SA-u-nu-latn', { maximumFractionDigits: 2 }).format(v)
export const cur = (v: number, c: string) => `${new Intl.NumberFormat('ar-SA-u-nu-latn', { maximumFractionDigits: v >= 100 ? 0 : 2 }).format(v)} ${c === 'SAR' ? 'ر.س' : c}`
const pct = (v: number) => `${n0(Math.abs(v))}٪`

/* Thresholds — tune here */
const T = {
  ctrLow: 0.7,          // link CTR % below which creative is likely the issue
  ctrGood: 1.8,
  freqHigh: 3.5,        // avg times one person saw the ads in the window
  cprJump: 20,          // % rise in cost per result worth flagging
  cprDrop: 15,          // % fall worth celebrating
  roasBad: 1,
  roasGood: 3,
  idleShare: 0.2,       // campaign spending >20% of the account with zero results
  minSpendForRules: 50, // ignore noise on tiny spend
}

export const TONE_RANK: Record<Tone, number> = { bad: 3, warn: 2, good: 1, info: 0 }
export const worstTone = (xs: { tone: Tone }[]): Tone => xs.reduce<Tone>((w, x) => (TONE_RANK[x.tone] > TONE_RANK[w] ? x.tone : w), 'good')

export function accountInsights(input: {
  account: AccountInfo
  range: RangeInfo
  kind: ResultKind
  current: Metrics
  previous: Metrics
  daily: DailyPoint[]
  campaigns?: CampaignRow[]
}): Insight[] {
  const { account: a, range, kind, current: c, previous: p, daily, campaigns } = input
  const out: Insight[] = []
  const L = RESULT_LABELS[kind]
  const money = (v: number) => cur(v, a.currency)

  // 1 — account health (blocks everything else)
  if (a.status === 'disabled') out.push({ id: 'status', tone: 'bad', title: 'الحساب الإعلاني معطّل', body: 'Meta عطّلت الحساب — لن تعمل أي حملة. افتح «جودة الحساب» في مدير الإعلانات لمعرفة السبب وتقديم طلب مراجعة.' })
  else if (a.status === 'unsettled') out.push({ id: 'status', tone: 'bad', title: 'مبالغ غير مسددة على الحساب', body: 'الإعلانات متوقفة حتى يُسدَّد المبلغ أو تُحدَّث وسيلة الدفع من «الفوترة» في مدير الإعلانات.' })
  else if (a.status === 'review') out.push({ id: 'status', tone: 'warn', title: 'الحساب تحت المراجعة', body: 'Meta تراجع الحساب حالياً — قد يتأثر الصرف. تابعه خلال اليوم.' })

  if (a.spendCap && a.amountSpent !== null) {
    const used = a.amountSpent / a.spendCap
    if (used >= 0.9) out.push({ id: 'cap', tone: used >= 1 ? 'bad' : 'warn', title: used >= 1 ? 'وصل الحساب لحد الإنفاق' : 'الحساب قريب من حد الإنفاق', body: `صُرف ${money(a.amountSpent)} من حد ${money(a.spendCap)}. ارفع الحد من إعدادات الدفع قبل أن تتوقف الإعلانات.` })
  }

  // 2 — stopped spending?
  const tail = daily.slice(-2)
  const before = daily.slice(0, -2)
  if (range.key !== 'last_month' && tail.length === 2 && tail.every(d => d.spend === 0) && before.some(d => d.spend > 0)) {
    out.push({ id: 'idle', tone: 'bad', title: 'توقف الصرف آخر يومين', body: 'الحساب كان يصرف ثم توقف. السبب عادة: انتهاء الحملات، رفض إعلان، أو مشكلة دفع. راجع مدير الإعلانات اليوم.' })
  }

  if (c.spend < T.minSpendForRules) {
    if (c.spend === 0 && !out.some(i => i.id === 'idle')) out.push({ id: 'nospend', tone: 'info', title: 'لا يوجد صرف في هذه الفترة', body: p.spend > 0 ? `في الفترة السابقة صُرف ${money(p.spend)}.` : 'لا توجد حملات تعمل على هذا الحساب حالياً.' })
    return out
  }

  // 3 — efficiency story: spend vs results vs cost
  const dSpend = delta(c.spend, p.spend)
  const dRes = delta(c.results, p.results)
  const dCpr = delta(c.costPerResult, p.costPerResult)
  if (dCpr !== null && p.results > 0) {
    if (dCpr >= T.cprJump) out.push({ id: 'cpr', tone: 'warn', title: `${L.cost} ارتفعت ${pct(dCpr)}`, body: `كانت ${money(p.costPerResult!)} وصارت ${money(c.costPerResult!)}. ${c.frequency >= T.freqHigh ? 'التكرار مرتفع، فالأغلب أن الجمهور ملّ من الإعلانات.' : (c.ctr ?? 0) < T.ctrLow ? 'نسبة النقر ضعيفة — جرّب تصاميم ونصوصاً جديدة.' : 'راجع الاستهداف والميزانيات للحملات الأغلى.'}` })
    else if (dCpr <= -T.cprDrop) out.push({ id: 'cpr', tone: 'good', title: `${L.cost} انخفضت ${pct(dCpr)}`, body: `من ${money(p.costPerResult!)} إلى ${money(c.costPerResult!)} — كل ريال الآن يجيب ${L.many} أكثر. هذا وقت مناسب لزيادة الميزانية تدريجياً.` })
  }
  if (dSpend !== null && dRes !== null && Math.abs(dSpend) >= 15 && kind !== 'reach') {
    if (dSpend > 0 && dRes < 0) out.push({ id: 'scale', tone: 'bad', title: 'صرف أكثر ونتائج أقل', body: `الإنفاق ↑${pct(dSpend)} بينما ${L.many} ↓${pct(dRes)}. أوقف الحملات الأضعف قبل رفع الميزانية أكثر.` })
    else if (dSpend > 0 && dRes > dSpend) out.push({ id: 'scale', tone: 'good', title: 'التوسّع ناجح', body: `الإنفاق ↑${pct(dSpend)} و${L.many} ↑${pct(dRes)} — النتائج زادت بأسرع من الميزانية.` })
  }

  // 4 — creative & audience
  if (c.ctr !== null && c.impressions > 2000) {
    if (c.ctr < T.ctrLow && kind !== 'reach' && kind !== 'videoViews') out.push({ id: 'ctr', tone: 'warn', title: `نسبة النقر منخفضة (${n2(c.ctr)}٪)`, body: 'من كل ١٠٠ شخص شاف الإعلان أقل من واحد ضغط عليه. المعتاد بين ١٪ و٢٪ — الصورة أو أول ثانيتين من الفيديو تحتاج تجديداً.' })
    else if (c.ctr >= T.ctrGood) out.push({ id: 'ctr', tone: 'good', title: `الإعلانات جذابة — نقر ${n2(c.ctr)}٪`, body: 'نسبة نقر أعلى من المعتاد. احتفظ بنفس أسلوب التصاميم وجرّبه في حملات أخرى.' })
  }
  if (c.frequency >= T.freqHigh && range.days <= 31) out.push({ id: 'freq', tone: 'warn', title: `الجمهور شاف الإعلان ${n1(c.frequency)} مرات`, body: 'التكرار العالي يرفع التكلفة ويزعج الناس. وسّع الجمهور أو بدّل الإعلانات.' })

  // 5 — revenue
  if (c.roas !== null && c.purchases > 0) {
    if (c.roas < T.roasBad) out.push({ id: 'roas', tone: 'bad', title: `العائد أقل من المصروف (${n2(c.roas)}×)`, body: `كل ريال إعلان رجع ${n2(c.roas)} ريال مبيعات. راجع الحملات قبل أن تستمر الخسارة.` })
    else if (c.roas >= T.roasGood) out.push({ id: 'roas', tone: 'good', title: `عائد ممتاز ${n2(c.roas)}×`, body: `كل ريال إعلان رجع ${n2(c.roas)} ريال مبيعات (${money(c.purchaseValue)} من ${money(c.spend)}).` })
  }

  // 6 — campaigns
  if (campaigns?.length) {
    const ranked = campaigns.filter(x => x.metrics.spend >= Math.max(T.minSpendForRules, c.spend * 0.05) && x.metrics.costPerResult !== null && x.resultKind === kind)
    if (ranked.length >= 2) {
      const best = [...ranked].sort((x, y) => x.metrics.costPerResult! - y.metrics.costPerResult!)[0]
      out.push({ id: 'best', tone: 'good', title: `أفضل حملة: ${best.name}`, body: `${n0(best.metrics.results)} ${L.many} بتكلفة ${money(best.metrics.costPerResult!)} للواحدة — الأرخص في الحساب.` })
    }
    const idle = campaigns.find(x => x.metrics.spend >= c.spend * T.idleShare && x.metrics.results === 0 && x.resultKind !== 'reach')
    if (idle) out.push({ id: 'waste', tone: 'bad', title: `حملة تصرف بدون نتائج: ${idle.name}`, body: `صرفت ${money(idle.metrics.spend)} (${pct((idle.metrics.spend / c.spend) * 100)} من الحساب) بلا ${RESULT_LABELS[idle.resultKind].many}. أوقفها أو غيّر هدفها.` })
  }

  // 7 — budget pacing (needs a monthly budget on the account)
  if (a.monthlyBudget && range.key === 'this_month') {
    const { day, daysInMonth } = monthProgress()
    const projected = (c.spend / day) * daysInMonth
    const ratio = projected / a.monthlyBudget
    if (ratio > 1.1) out.push({ id: 'pace', tone: 'warn', title: 'الصرف أسرع من الميزانية', body: `بهذا المعدل سيُصرف ${money(projected)} هذا الشهر من ميزانية ${money(a.monthlyBudget)}. خفّض الميزانيات اليومية قليلاً.` })
    else if (ratio < 0.85) out.push({ id: 'pace', tone: 'info', title: 'الصرف أبطأ من الميزانية', body: `المتوقع ${money(projected)} من ${money(a.monthlyBudget)} — يتبقى ${money(a.monthlyBudget - projected)} غير مستغل.` })
    else out.push({ id: 'pace', tone: 'good', title: 'الصرف على المسار', body: `المتوقع ${money(projected)} من ميزانية ${money(a.monthlyBudget)} الشهرية.` })
  }

  // 8 — target cost
  if (a.targetCpr && c.costPerResult !== null) {
    const over = ((c.costPerResult - a.targetCpr) / a.targetCpr) * 100
    if (over > 10) out.push({ id: 'target', tone: 'warn', title: `${L.cost} أعلى من الهدف بـ ${pct(over)}`, body: `الهدف ${money(a.targetCpr)} والفعلي ${money(c.costPerResult)}.` })
    else out.push({ id: 'target', tone: 'good', title: `ضمن الهدف المتفق عليه`, body: `${L.cost} ${money(c.costPerResult)} مقابل هدف ${money(a.targetCpr)}.` })
  }

  return out.sort((x, y) => TONE_RANK[y.tone] - TONE_RANK[x.tone])
}

/** A one-paragraph Arabic summary for the top of a report. */
export function narrative(a: AccountInfo, kind: ResultKind, c: Metrics, p: Metrics, range: RangeInfo): string {
  const L = RESULT_LABELS[kind]
  const money = (v: number) => cur(v, a.currency)
  if (c.spend === 0) return `لم يُصرف شيء على الإعلانات خلال ${range.label}.`
  const parts = [`خلال ${range.label} صُرف ${money(c.spend)}`]
  if (kind === 'reach') parts.push(`ووصلت الإعلانات إلى ${n0(c.reach)} شخص`)
  else parts.push(`وجاءت ${n0(c.results)} ${L.many}${c.costPerResult !== null ? ` بتكلفة ${money(c.costPerResult)} للواحدة` : ''}`)
  const dR = delta(c.results, p.results)
  if (dR !== null && kind !== 'reach') parts.push(dR >= 0 ? `— بزيادة ${pct(dR)} عن الفترة السابقة` : `— بانخفاض ${pct(dR)} عن الفترة السابقة`)
  let s = parts.join(' ') + '.'
  if (c.roas !== null && c.purchases > 0) s += ` المبيعات المنسوبة للإعلانات ${money(c.purchaseValue)} (عائد ${n2(c.roas)}×).`
  s += ` شاهد الإعلانات ${n0(c.reach)} شخص بمعدل ${n1(c.frequency || 0)} مرة لكل شخص.`
  return s
}
