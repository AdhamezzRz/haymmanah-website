/**
 * Portal module registry — the single list the whole portal reads.
 * Add a module here and it appears in the sidebar, API, search and ⌘K.
 *
 * To add a field: append one line to a module's `fields`. It shows up in the
 * form, the detail page, CSV export, and (with `table: true`) the list.
 */
import type { ModuleDef, Option } from '../schema'
import { ALL_ROLES, STAFF_ROLES, ADMIN_ONLY } from '../schema'
import { sectors, disciplines } from '@/lib/work'

/* ── Shared option sets ─────────────────────────────────────────────── */

export const PRIORITY: Option[] = [
  { value: 'low', label: 'منخفضة', color: '#6B7A99' },
  { value: 'normal', label: 'عادية', color: '#4C63C7' },
  { value: 'high', label: 'عالية', color: '#D98E04' },
  { value: 'urgent', label: 'عاجلة', color: '#C4504A' },
]

export const PLATFORMS: Option[] = [
  { value: 'instagram', label: 'إنستقرام', color: '#C13584' },
  { value: 'tiktok', label: 'تيك توك', color: '#111111' },
  { value: 'snapchat', label: 'سناب شات', color: '#C9B400' },
  { value: 'x', label: 'إكس', color: '#2B2B2B' },
  { value: 'youtube', label: 'يوتيوب', color: '#C4302B' },
  { value: 'linkedin', label: 'لينكدإن', color: '#0A66C2' },
  { value: 'google', label: 'قوقل / خرائط', color: '#2E7D32' },
  { value: 'website', label: 'الموقع', color: '#4C63C7' },
]

export const PAYMENT_METHODS: Option[] = [
  { value: 'bank', label: 'تحويل بنكي' },
  { value: 'mada', label: 'مدى' },
  { value: 'stcpay', label: 'STC Pay' },
  { value: 'cash', label: 'نقداً' },
  { value: 'other', label: 'أخرى' },
]

/** Where a client or a sales opportunity came from. */
export const LEAD_SOURCES: Option[] = [
  { value: 'referral', label: 'توصية من عميل' },
  { value: 'instagram', label: 'إنستقرام' },
  { value: 'tiktok', label: 'تيك توك' },
  { value: 'snapchat', label: 'سناب شات' },
  { value: 'google', label: 'بحث قوقل' },
  { value: 'website', label: 'نموذج الموقع' },
  { value: 'whatsapp', label: 'واتساب مباشر' },
  { value: 'event', label: 'معرض / فعالية' },
  { value: 'outbound', label: 'تواصلنا نحن معه' },
  { value: 'other', label: 'أخرى' },
]

/** Sales pipeline. `prob` is the default chance of winning at that stage (used for the forecast). */
export const DEAL_STAGES: (Option & { prob: number })[] = [
  { value: 'new', label: 'فرصة جديدة', color: '#6B7A99', prob: 10 },
  { value: 'contacted', label: 'تم التواصل', color: '#4C63C7', prob: 20 },
  { value: 'meeting', label: 'اجتماع / عرض تقديمي', color: '#1F8FB8', prob: 40 },
  { value: 'proposal', label: 'عرض سعر مُرسل', color: '#B0589E', prob: 60 },
  { value: 'negotiation', label: 'تفاوض', color: '#D98E04', prob: 80 },
  { value: 'won', label: 'مكسوبة', color: '#2E9E6B', prob: 100 },
  { value: 'lost', label: 'خسرناها', color: '#8A8F9E', prob: 0 },
]
export const DEAL_CLOSED = ['won', 'lost']

export function dealProbability(deal: Record<string, unknown>): number {
  const custom = deal.probability
  if (typeof custom === 'number' && Number.isFinite(custom)) return Math.min(100, Math.max(0, custom))
  return DEAL_STAGES.find(s => s.value === deal.stage)?.prob ?? 0
}

const sectorOptions: Option[] = sectors.map(s => ({ value: s, label: s }))
const disciplineOptions: Option[] = disciplines.map(d => ({ value: d, label: d }))

/* ── CRM ────────────────────────────────────────────────────────────── */

export const clients: ModuleDef = {
  key: 'clients',
  label: 'العملاء',
  singular: 'عميل',
  newLabel: 'عميل جديد',
  description: 'ملف كل عميل: بياناته، من يديره، متى آخر تواصل، ومتى المتابعة القادمة.',
  icon: 'clients',
  color: '#4C63C7',
  titleField: 'name',
  subtitleField: 'sector',
  statusField: 'status',
  defaultSort: { key: 'updatedAt', dir: 'desc' },
  views: ['table', 'board'],
  permissions: { read: ALL_ROLES, write: STAFF_ROLES },
  nav: true,
  group: 'crm',
  help: {
    what: 'هنا كل شركة أو شخص تتعاملون معه — سواء عميل حالي يدفع اشتراكاً، أو عميل محتمل ما زلتم تتواصلون معه.',
    example: 'مثال: «مطعم الديوان» عميل نشط باشتراك ١٢٬٠٠٠ ر.س شهرياً، تديره سارة، آخر تواصل قبل ٣ أيام، والمتابعة القادمة يوم الأحد.',
    tips: ['اضغط على أي عميل لترى مشاريعه وفواتيره وسجل التواصل معه في صفحة واحدة.', 'بدّل إلى عرض «لوحة» واسحب العميل بين الأعمدة لتغيير حالته.'],
  },
  fields: [
    { key: 'name', label: 'اسم العميل', type: 'text', required: true, table: true, search: true, placeholder: 'مثال: مطعم الديوان' },
    { key: 'brandEn', label: 'الاسم بالإنجليزية', type: 'text', half: true, search: true },
    { key: 'sector', label: 'القطاع', type: 'select', options: sectorOptions, half: true, table: true },
    { key: 'status', label: 'الحالة', type: 'select', required: true, default: 'lead', table: true, options: [
      { value: 'lead', label: 'عميل محتمل', color: '#6B7A99' },
      { value: 'proposal', label: 'عرض سعر', color: '#D98E04' },
      { value: 'active', label: 'نشط', color: '#2E9E6B' },
      { value: 'paused', label: 'متوقف مؤقتاً', color: '#B07A2A' },
      { value: 'ended', label: 'منتهي', color: '#8A8F9E' },
    ] },
    { key: 'tier', label: 'الأهمية', type: 'select', half: true, default: 'core', options: [
      { value: 'vip', label: 'مميّز VIP', color: '#D98E04' },
      { value: 'core', label: 'أساسي', color: '#4C63C7' },
      { value: 'small', label: 'صغير', color: '#6B7A99' },
    ] },
    { key: 'source', label: 'كيف وصل إلينا؟', type: 'select', options: LEAD_SOURCES, half: true, help: 'يساعدك تعرف أي قناة تجيب أفضل العملاء' },
    { key: 'retainer', label: 'الاشتراك الشهري (ر.س)', type: 'money', half: true, table: true, min: 0 },
    { key: 'startDate', label: 'بداية التعاقد', type: 'date', half: true },
    { key: 'owner', label: 'مدير الحساب', type: 'relation', relation: 'team', half: true, table: true },
    { key: 'nextFollowUp', label: 'المتابعة القادمة', type: 'date', half: true, table: true, help: 'سيصلك تنبيه في هذا اليوم' },
    { key: 'contactName', label: 'اسم المسؤول', type: 'text', half: true, search: true },
    { key: 'phone', label: 'الجوال', type: 'phone', half: true, placeholder: '05xxxxxxxx', search: true },
    { key: 'email', label: 'البريد الإلكتروني', type: 'email', half: true },
    { key: 'city', label: 'المدينة', type: 'text', half: true, default: 'الرياض' },
    { key: 'website', label: 'الموقع الإلكتروني', type: 'url', half: true },
    { key: 'instagram', label: 'حساب إنستقرام', type: 'text', half: true, placeholder: '@username' },
    { key: 'vatNumber', label: 'الرقم الضريبي', type: 'text', half: true, placeholder: '3xxxxxxxxxxxxxx' },
    { key: 'crNumber', label: 'السجل التجاري', type: 'text', half: true },
    { key: 'driveUrl', label: 'مجلد الملفات (Drive)', type: 'url' },
    { key: 'color', label: 'لون العميل', type: 'color', half: true, default: '#4C63C7' },
    { key: 'tags', label: 'وسوم', type: 'tags' },
    { key: 'notes', label: 'ملاحظات', type: 'textarea' },
    { key: 'lastContactAt', label: 'آخر تواصل', type: 'datetime', readonly: true },
  ],
}

export const deals: ModuleDef = {
  key: 'deals',
  label: 'فرص البيع',
  singular: 'فرصة',
  newLabel: 'فرصة جديدة',
  description: 'كل صفقة محتملة من أول اهتمام حتى التوقيع — اسحبها بين المراحل وشاهد توقّع الإيراد.',
  icon: 'deals',
  color: '#1F8FB8',
  titleField: 'title',
  subtitleField: 'client',
  statusField: 'stage',
  defaultSort: { key: 'expectedClose', dir: 'asc' },
  views: ['board', 'table'],
  permissions: { read: STAFF_ROLES, write: STAFF_ROLES },
  nav: true,
  group: 'crm',
  help: {
    what: 'الفرصة = صفقة ممكن تكسبونها. كل فرصة لها قيمة متوقعة ومرحلة. كلما تقدّمت المرحلة ارتفع احتمال الفوز.',
    example: 'مثال: «هوية بصرية لعيادة النخبة» بقيمة ١٨٬٠٠٠ ر.س في مرحلة «عرض سعر مُرسل» (احتمال ٦٠٪) ⟵ تُحسب في التوقّع بـ ١٠٬٨٠٠ ر.س.',
    tips: ['عند سحب الفرصة إلى «مكسوبة» يتحوّل العميل تلقائياً إلى «نشط».', 'حدّد «المتابعة القادمة» ليذكّرك النظام.'],
  },
  fields: [
    { key: 'title', label: 'عنوان الفرصة', type: 'text', required: true, table: true, search: true, placeholder: 'مثال: إدارة حسابات مطعم الديوان' },
    { key: 'client', label: 'العميل', type: 'relation', relation: 'clients', required: true, table: true, half: true },
    { key: 'value', label: 'القيمة المتوقعة (ر.س)', type: 'money', required: true, table: true, half: true, min: 0, help: 'إجمالي قيمة العقد المتوقعة' },
    { key: 'stage', label: 'المرحلة', type: 'select', required: true, default: 'new', table: true, options: DEAL_STAGES },
    { key: 'owner', label: 'مسؤول المبيعات', type: 'relation', relation: 'team', half: true, table: true },
    { key: 'source', label: 'مصدر الفرصة', type: 'select', options: LEAD_SOURCES, half: true },
    { key: 'expectedClose', label: 'تاريخ الإغلاق المتوقع', type: 'date', half: true, table: true },
    { key: 'nextFollowUp', label: 'المتابعة القادمة', type: 'date', half: true, table: true, help: 'سيصلك تنبيه في هذا اليوم' },
    { key: 'probability', label: 'احتمال الفوز %', type: 'percent', half: true, min: 0, max: 100, help: 'اتركه فارغاً ليُحسب تلقائياً من المرحلة' },
    { key: 'services', label: 'الخدمات المطلوبة', type: 'multiselect', options: disciplineOptions },
    { key: 'lostReason', label: 'سبب الخسارة', type: 'select', half: true, showIf: { field: 'stage', in: ['lost'] }, options: [
      { value: 'price', label: 'السعر' },
      { value: 'competitor', label: 'اختار منافساً' },
      { value: 'timing', label: 'التوقيت غير مناسب' },
      { value: 'no-response', label: 'انقطع التواصل' },
      { value: 'scope', label: 'الخدمة لا تناسبه' },
      { value: 'other', label: 'سبب آخر' },
    ] },
    { key: 'notes', label: 'ملاحظات', type: 'textarea', search: true },
    { key: 'closedAt', label: 'تاريخ الإغلاق الفعلي', type: 'date', readonly: true },
  ],
}

export const interactions: ModuleDef = {
  key: 'interactions',
  label: 'سجل التواصل',
  singular: 'تواصل',
  newLabel: 'تسجيل تواصل',
  description: 'كل اتصال، اجتماع أو رسالة مع عميل — حتى لا يضيع وعد ولا تُنسى متابعة.',
  icon: 'interactions',
  color: '#C47A4A',
  titleField: 'subject',
  subtitleField: 'client',
  statusField: 'type',
  defaultSort: { key: 'at', dir: 'desc' },
  views: ['table', 'calendar'],
  calendarField: 'at',
  permissions: { read: STAFF_ROLES, write: STAFF_ROLES },
  nav: true,
  group: 'crm',
  help: {
    what: 'دفتر يسجّل كل مرة تواصلتم فيها مع عميل: ماذا قيل، وما الخطوة التالية ومتى.',
    example: 'مثال: «اتصال مع أبو خالد — وافق مبدئياً على باقة الريلز، يريد العرض مكتوباً» ⟵ الخطوة التالية: إرسال العرض يوم الثلاثاء.',
    tips: ['عند تسجيل «موعد الخطوة التالية» يُحدَّث تاريخ المتابعة في ملف العميل والفرصة تلقائياً.'],
  },
  fields: [
    { key: 'subject', label: 'ملخص في سطر', type: 'text', required: true, table: true, search: true, placeholder: 'مثال: اتصال متابعة عرض السعر' },
    { key: 'type', label: 'نوع التواصل', type: 'select', required: true, default: 'call', table: true, half: true, options: [
      { value: 'call', label: 'اتصال', color: '#4C63C7' },
      { value: 'whatsapp', label: 'واتساب', color: '#2E9E6B' },
      { value: 'meeting', label: 'اجتماع', color: '#B0589E' },
      { value: 'email', label: 'بريد إلكتروني', color: '#1F8FB8' },
      { value: 'visit', label: 'زيارة ميدانية', color: '#D98E04' },
    ] },
    { key: 'at', label: 'التاريخ والوقت', type: 'datetime', required: true, table: true, half: true },
    { key: 'client', label: 'العميل', type: 'relation', relation: 'clients', required: true, table: true, half: true },
    { key: 'deal', label: 'الفرصة (اختياري)', type: 'relation', relation: 'deals', half: true },
    { key: 'outcome', label: 'النتيجة', type: 'select', half: true, table: true, options: [
      { value: 'positive', label: 'إيجابية', color: '#2E9E6B' },
      { value: 'neutral', label: 'عادية', color: '#6B7A99' },
      { value: 'negative', label: 'سلبية', color: '#C4504A' },
      { value: 'no-answer', label: 'لم يرد', color: '#8A8F9E' },
    ] },
    { key: 'by', label: 'من تواصل؟', type: 'relation', relation: 'team', half: true, table: true },
    { key: 'details', label: 'التفاصيل', type: 'textarea', search: true },
    { key: 'nextAction', label: 'الخطوة التالية', type: 'text', placeholder: 'مثال: إرسال عرض السعر المكتوب' },
    { key: 'nextDate', label: 'موعد الخطوة التالية', type: 'date', half: true, help: 'يُنسخ تلقائياً إلى «المتابعة القادمة» للعميل' },
  ],
}

/* ── Work ───────────────────────────────────────────────────────────── */

export const projects: ModuleDef = {
  key: 'projects',
  label: 'المشاريع',
  singular: 'مشروع',
  newLabel: 'مشروع جديد',
  description: 'كل تعاقد أو حملة كمشروع له جدول ومخرجات وميزانية ومسؤول.',
  icon: 'projects',
  color: '#B0589E',
  titleField: 'title',
  subtitleField: 'client',
  statusField: 'status',
  defaultSort: { key: 'dueDate', dir: 'asc' },
  views: ['table', 'board'],
  permissions: { read: ALL_ROLES, write: ALL_ROLES },
  nav: true,
  group: 'work',
  help: {
    what: 'المشروع = عمل متفق عليه مع عميل له بداية ونهاية. تحته مهام الفريق ومنشورات المحتوى والفواتير.',
    example: 'مثال: «إدارة حسابات مطعم الديوان — نوفمبر» ميزانيته ١٢٬٠٠٠ ر.س، تسليمه ٣٠ نوفمبر، وتحته ٦ مهام.',
  },
  fields: [
    { key: 'title', label: 'اسم المشروع', type: 'text', required: true, table: true, search: true, placeholder: 'مثال: إطلاق الهوية الجديدة' },
    { key: 'client', label: 'العميل', type: 'relation', relation: 'clients', required: true, table: true, half: true },
    { key: 'owner', label: 'المسؤول', type: 'relation', relation: 'team', half: true, table: true },
    { key: 'status', label: 'الحالة', type: 'select', required: true, default: 'planning', table: true, options: [
      { value: 'planning', label: 'تخطيط', color: '#6B7A99' },
      { value: 'active', label: 'قيد التنفيذ', color: '#4C63C7' },
      { value: 'review', label: 'مراجعة العميل', color: '#D98E04' },
      { value: 'delivered', label: 'تم التسليم', color: '#2E9E6B' },
      { value: 'archived', label: 'مؤرشف', color: '#8A8F9E' },
    ] },
    { key: 'priority', label: 'الأولوية', type: 'select', options: PRIORITY, default: 'normal', half: true },
    { key: 'services', label: 'الخدمات', type: 'multiselect', options: disciplineOptions, table: true },
    { key: 'startDate', label: 'تاريخ البداية', type: 'date', half: true },
    { key: 'dueDate', label: 'تاريخ التسليم', type: 'date', half: true, table: true },
    { key: 'budget', label: 'الميزانية (ر.س)', type: 'money', half: true, min: 0 },
    { key: 'portfolioReady', label: 'جاهز للنشر كدراسة حالة على الموقع', type: 'boolean', half: true },
    { key: 'summary', label: 'ملخص المشروع', type: 'textarea', search: true },
    { key: 'deliverables', label: 'المخرجات المتفق عليها', type: 'textarea', help: 'سطر لكل مخرج' },
    { key: 'driveUrl', label: 'مجلد الملفات (Drive)', type: 'url' },
    { key: 'tags', label: 'وسوم', type: 'tags' },
  ],
}

export const tasks: ModuleDef = {
  key: 'tasks',
  label: 'المهام',
  singular: 'مهمة',
  newLabel: 'مهمة جديدة',
  description: 'لوحة عمل الفريق اليومية — اسحب، أنجز، ثم يقيّمها المشرف بالنجوم.',
  icon: 'tasks',
  color: '#2E9E6B',
  titleField: 'title',
  subtitleField: 'project',
  statusField: 'status',
  defaultSort: { key: 'dueDate', dir: 'asc' },
  views: ['board', 'table', 'calendar'],
  calendarField: 'dueDate',
  permissions: { read: ALL_ROLES, write: ALL_ROLES },
  nav: true,
  group: 'work',
  help: {
    what: 'كل عمل مطلوب من شخص محدد بتاريخ محدد. تتحرك المهمة: قيد الانتظار ← جارٍ العمل ← للمراجعة ← مكتملة. بعد اكتمالها يعطيها المشرف تقييماً من ٥ نجوم.',
    example: 'مثال: «مونتاج ريل الافتتاح» مسندة لفهد، تستحق الخميس، فيها ٣ خطوات فرعية. أنجزها الأربعاء ⟵ «في الوقت» ✓، وقيّمتها سارة ★★★★★.',
    tips: ['التنبيهات (الجرس أعلى الصفحة) تذكّرك بما يستحق اليوم وغداً وما تأخّر.', 'التقييم يظهر في لوحة «المهام والفريق» كمتوسط لكل عضو.'],
  },
  fields: [
    { key: 'title', label: 'المهمة', type: 'text', required: true, table: true, search: true, placeholder: 'مثال: مونتاج ريل الافتتاح' },
    { key: 'status', label: 'الحالة', type: 'select', required: true, default: 'todo', table: true, options: [
      { value: 'todo', label: 'قيد الانتظار', color: '#6B7A99' },
      { value: 'doing', label: 'جارٍ العمل', color: '#4C63C7' },
      { value: 'review', label: 'للمراجعة', color: '#D98E04' },
      { value: 'done', label: 'مكتملة', color: '#2E9E6B' },
    ] },
    { key: 'assignee', label: 'المكلّف', type: 'relation', relation: 'team', half: true, table: true },
    { key: 'priority', label: 'الأولوية', type: 'select', options: PRIORITY, default: 'normal', half: true, table: true },
    { key: 'project', label: 'المشروع', type: 'relation', relation: 'projects', half: true, table: true },
    { key: 'client', label: 'العميل', type: 'relation', relation: 'clients', half: true },
    { key: 'dueDate', label: 'تاريخ الاستحقاق', type: 'date', half: true, table: true, help: 'يصلك تنبيه قبله بيوم وفي يومه' },
    { key: 'estimateHours', label: 'الساعات المقدّرة', type: 'number', half: true, min: 0, step: 0.5 },
    { key: 'description', label: 'التفاصيل', type: 'textarea', search: true },
    { key: 'checklist', label: 'خطوات فرعية', type: 'checklist', help: 'قسّم المهمة لخطوات صغيرة وعلّم كل خطوة عند إنجازها' },
    { key: 'tags', label: 'وسوم', type: 'tags' },
    { key: 'rating', label: 'تقييم الإنجاز', type: 'rating', table: true, showIf: { field: 'status', in: ['done'] }, writeRoles: STAFF_ROLES, help: '٥ = ممتاز وفي الوقت · ٣ = مقبول · ١ = يحتاج إعادة. يقيّمها المشرف أو المدير.' },
    { key: 'ratingNote', label: 'ملاحظة التقييم', type: 'textarea', showIf: { field: 'status', in: ['done'] }, writeRoles: STAFF_ROLES, placeholder: 'ما الذي كان ممتازاً؟ ما الذي يتحسّن المرة القادمة؟' },
    { key: 'completedAt', label: 'اكتملت في', type: 'datetime', readonly: true },
  ],
}

export const content: ModuleDef = {
  key: 'content',
  label: 'تقويم المحتوى',
  singular: 'منشور',
  newLabel: 'منشور جديد',
  description: 'كل منشور لكل عميل على كل منصة — من الفكرة إلى النشر.',
  icon: 'content',
  color: '#C47A4A',
  titleField: 'title',
  subtitleField: 'client',
  statusField: 'status',
  defaultSort: { key: 'publishAt', dir: 'asc' },
  views: ['calendar', 'board', 'table'],
  calendarField: 'publishAt',
  permissions: { read: ALL_ROLES, write: ALL_ROLES },
  nav: true,
  group: 'work',
  help: {
    what: 'خطة النشر لكل العملاء في تقويم واحد. كل منشور يمر بمراحل: فكرة ← كتابة ← تصميم ← مراجعة العميل ← معتمد ← مجدول ← منشور.',
    example: 'مثال: «ريل عروض الخميس» لمطعم الديوان على إنستقرام، موعده الخميس ٧ مساءً، حالته «تصميم / مونتاج».',
    tips: ['اضغط على أي يوم في التقويم لإضافة منشور في ذلك اليوم مباشرة.'],
  },
  fields: [
    { key: 'title', label: 'عنوان المنشور', type: 'text', required: true, table: true, search: true, placeholder: 'مثال: ريل عرض نهاية الأسبوع' },
    { key: 'client', label: 'العميل', type: 'relation', relation: 'clients', required: true, half: true, table: true },
    { key: 'platform', label: 'المنصة', type: 'select', options: PLATFORMS, required: true, half: true, table: true, default: 'instagram' },
    { key: 'format', label: 'الصيغة', type: 'select', half: true, default: 'reel', options: [
      { value: 'reel', label: 'ريل' },
      { value: 'post', label: 'منشور' },
      { value: 'carousel', label: 'كاروسيل' },
      { value: 'story', label: 'ستوري' },
      { value: 'video', label: 'فيديو طويل' },
      { value: 'article', label: 'مقال' },
      { value: 'ad', label: 'إعلان ممول' },
    ] },
    { key: 'status', label: 'الحالة', type: 'select', required: true, default: 'idea', table: true, options: [
      { value: 'idea', label: 'فكرة', color: '#6B7A99' },
      { value: 'writing', label: 'كتابة', color: '#4C63C7' },
      { value: 'design', label: 'تصميم / مونتاج', color: '#B0589E' },
      { value: 'review', label: 'مراجعة العميل', color: '#D98E04' },
      { value: 'approved', label: 'معتمد', color: '#2E9E6B' },
      { value: 'scheduled', label: 'مجدول', color: '#1F8FB8' },
      { value: 'published', label: 'منشور', color: '#0B6B3A' },
    ] },
    { key: 'publishAt', label: 'موعد النشر', type: 'datetime', half: true, table: true },
    { key: 'assignee', label: 'المكلّف', type: 'relation', relation: 'team', half: true },
    { key: 'caption', label: 'النص / الكابشن', type: 'textarea', search: true },
    { key: 'assetUrl', label: 'رابط التصميم / الفيديو', type: 'url' },
    { key: 'notes', label: 'ملاحظات داخلية', type: 'textarea' },
  ],
}

/** Shoots, edits and design runs — the production side of the content the site shows. */
export const PRODUCTION_STAGES: Option[] = [
  { value: 'brief', label: 'فكرة / بريف', color: '#6B7A99' },
  { value: 'planning', label: 'تخطيط وسكربت', color: '#4C63C7' },
  { value: 'scheduled', label: 'موعد التصوير محدد', color: '#1F8FB8' },
  { value: 'shooting', label: 'تصوير', color: '#C47A4A' },
  { value: 'editing', label: 'مونتاج / تصميم', color: '#B0589E' },
  { value: 'review', label: 'مراجعة العميل', color: '#D98E04' },
  { value: 'delivered', label: 'سُلّم للعميل', color: '#2E9E6B' },
  { value: 'onsite', label: 'منشور في موقعنا', color: '#0B6B3A' },
]

export const productions: ModuleDef = {
  key: 'productions',
  label: 'الإنتاج الإعلامي',
  singular: 'إنتاج',
  newLabel: 'إنتاج جديد',
  description: 'جلسات التصوير والمونتاج والتصميم لكل عميل — من الفكرة إلى التسليم، ثم إلى صفحة الأعمال في موقعنا.',
  icon: 'camera',
  color: '#8E5BD0',
  titleField: 'title',
  subtitleField: 'client',
  statusField: 'status',
  defaultSort: { key: 'shootDate', dir: 'asc' },
  views: ['board', 'calendar', 'table'],
  calendarField: 'shootDate',
  permissions: { read: ALL_ROLES, write: ALL_ROLES },
  nav: true,
  group: 'work',
  help: {
    what: 'كل جلسة إنتاج (تصوير منتجات، ريلز، تغطية فعالية، بودكاست، تصميم بوسترات) تمر بمراحل: فكرة ← تخطيط ← موعد التصوير ← تصوير ← مونتاج ← مراجعة العميل ← تسليم ← منشور في موقعنا.',
    example: 'مثال: «تصوير قائمة الشتاء» لمطعم روزا، الخميس ٤ عصراً في الفرع، المصوّر خالد، ٨ ريلز و٢٠ صورة. بعد التسليم ترفع أفضل اللقطات لمكتبة الوسائط وتضيفها لدراسة الحالة.',
    tips: [
      'اسحب البطاقة بين الأعمدة في عرض «لوحة» لتغيير مرحلتها.',
      'إذا ظهر أشخاص في المادة، فعّل «يظهر أشخاص» وتأكد من الموافقة — الموقع لا يشغّل وجوه الناس تلقائياً بلا صوت.',
      'في مكتبة الوسائط اربط كل ملف بجلسة الإنتاج ليسهل إيجاده لاحقاً.',
    ],
  },
  fields: [
    { key: 'title', label: 'اسم الجلسة', type: 'text', required: true, table: true, search: true, placeholder: 'مثال: تصوير قائمة الشتاء' },
    { key: 'client', label: 'العميل', type: 'relation', relation: 'clients', required: true, half: true, table: true },
    { key: 'type', label: 'نوع الإنتاج', type: 'select', half: true, table: true, default: 'video', options: [
      { value: 'photo', label: 'تصوير فوتوغرافي', color: '#4C63C7' },
      { value: 'video', label: 'فيديو / ريلز', color: '#C4302B' },
      { value: 'event', label: 'تغطية فعالية', color: '#D98E04' },
      { value: 'podcast', label: 'بودكاست', color: '#8E5BD0' },
      { value: 'design', label: 'تصميم بوسترات', color: '#B0589E' },
      { value: 'influencer', label: 'مدونين ومؤثرين', color: '#2E9E6B' },
    ] },
    { key: 'status', label: 'المرحلة', type: 'select', required: true, default: 'brief', table: true, options: PRODUCTION_STAGES },
    { key: 'shootDate', label: 'موعد التصوير', type: 'datetime', half: true, table: true, help: 'يظهر في تقويم الإنتاج' },
    { key: 'dueDate', label: 'موعد التسليم', type: 'date', half: true, table: true, help: 'سيصلك تنبيه إن تأخر' },
    { key: 'location', label: 'المكان', type: 'text', half: true, placeholder: 'مثال: فرع العليا / استوديو هيمنة' },
    { key: 'lead', label: 'المسؤول عن الجلسة', type: 'relation', relation: 'team', half: true, table: true },
    { key: 'crew', label: 'الطاقم', type: 'tags', help: 'المصوّر، المونتير، المودل…' },
    { key: 'shotList', label: 'قائمة اللقطات / المخرجات', type: 'checklist' },
    { key: 'people', label: 'يظهر أشخاص يمكن التعرف عليهم', type: 'boolean', half: true, help: 'المادة التي فيها وجوه تُعرض في الموقع بزر تشغيل مع الصوت فقط' },
    { key: 'consent', label: 'موافقة الظهور موقّعة', type: 'boolean', half: true },
    { key: 'budget', label: 'تكلفة الإنتاج (ر.س)', type: 'money', half: true, min: 0, writeRoles: STAFF_ROLES },
    { key: 'driveUrl', label: 'مجلد المواد الخام (Drive)', type: 'url', half: true },
    { key: 'notes', label: 'ملاحظات', type: 'textarea', search: true },
  ],
}

/* ── Website inquiries ───────────────────────────────────────────── */
/** Requests that come in from the public site's forms (production packages, contact). */
export const INQUIRY_STAGES: Option[] = [
  { value: 'new', label: 'جديد', color: '#C4302B' },
  { value: 'contacted', label: 'تم التواصل', color: '#D98E04' },
  { value: 'consultation', label: 'استشارة تشخيصية', color: '#4C63C7' },
  { value: 'proposal', label: 'عرض مُرسل', color: '#8E5BD0' },
  { value: 'won', label: 'تم التعاقد', color: '#2E9E6B' },
  { value: 'lost', label: 'لم يتم', color: '#8A8F9E' },
]

export const INQUIRY_SOURCES: Option[] = [
  { value: 'production-custom', label: 'استمارة الباقة المخصصة', color: '#8E5BD0' },
  { value: 'production-package', label: 'حجز باقة إنتاج', color: '#B0589E' },
  { value: 'contact', label: 'صفحة تواصل معنا', color: '#1F8FB8' },
  { value: 'callback', label: 'طلب اتصال سريع', color: '#2E9E6B' },
]

export const inquiries: ModuleDef = {
  key: 'inquiries',
  label: 'طلبات الموقع',
  singular: 'طلب',
  newLabel: 'طلب جديد',
  description: 'كل طلب يصل من موقع himna.sa — استمارة الباقة المخصصة، حجز الباقات، وتواصل معنا — من وصوله حتى التعاقد.',
  icon: 'mail',
  color: '#C4302B',
  titleField: 'name',
  subtitleField: 'company',
  statusField: 'status',
  defaultSort: { key: 'createdAt', dir: 'desc' },
  views: ['board', 'table'],
  permissions: { read: STAFF_ROLES, write: STAFF_ROLES },
  nav: true,
  group: 'crm',
  help: {
    what: 'حين يرسل عميل محتمل استمارة من الموقع تظهر هنا فوراً مع كل ما كتبه، ويصلك تنبيه. اسحب البطاقة بين المراحل: جديد ← تم التواصل ← استشارة تشخيصية ← عرض مُرسل ← تعاقد.',
    example: 'مثال: «سارة — مقهى ورد» طلبت باقة نمو، ٨ ريلز شهرياً. تتصل بها وتنقلها إلى «استشارة تشخيصية» — يبدأ عدّاد الـ٤٨ ساعة للعرض المكتوب، وينبّهك النظام إن تأخر.',
    tips: [
      'وعدنا العميل في الصفحة بعرض مكتوب خلال ٤٨ ساعة بعد الاستشارة — النظام يذكّرك قبل انتهاء المهلة.',
      'اربط الطلب بعميل في «العملاء» حين يتعاقد ليبقى تاريخه كاملاً.',
    ],
  },
  fields: [
    { key: 'name', label: 'الاسم', type: 'text', required: true, table: true, search: true, half: true },
    { key: 'company', label: 'الشركة أو العلامة', type: 'text', table: true, search: true, half: true },
    { key: 'phone', label: 'الجوال', type: 'phone', table: true, half: true },
    { key: 'email', label: 'البريد', type: 'email', half: true, search: true },
    { key: 'status', label: 'المرحلة', type: 'select', required: true, default: 'new', table: true, options: INQUIRY_STAGES },
    { key: 'source', label: 'المصدر', type: 'select', options: INQUIRY_SOURCES, half: true, table: true, default: 'production-custom' },
    { key: 'package', label: 'الباقة المطلوبة', type: 'text', half: true, table: true },
    { key: 'owner', label: 'المسؤول', type: 'relation', relation: 'team', half: true, table: true },
    { key: 'client', label: 'العميل في النظام', type: 'relation', relation: 'clients', half: true, help: 'اربطه بعد التعاقد' },
    { key: 'contactMethod', label: 'طريقة التواصل المفضلة', type: 'text', half: true },
    { key: 'contactTime', label: 'الوقت المفضل للاتصال', type: 'text', half: true },
    { key: 'sector', label: 'القطاع', type: 'text', half: true, table: true },
    { key: 'hasIdentity', label: 'لديه هوية بصرية؟', type: 'text', half: true },
    { key: 'socials', label: 'حساباته على المنصات', type: 'textarea' },
    { key: 'services', label: 'ما يحتاجه', type: 'tags' },
    { key: 'reels', label: 'الريلز شهرياً', type: 'text', half: true },
    { key: 'photos', label: 'الصور شهرياً', type: 'text', half: true },
    { key: 'location', label: 'مكان التصوير', type: 'text', half: true },
    { key: 'budget', label: 'الميزانية الشهرية', type: 'text', half: true, table: true },
    { key: 'contractType', label: 'نوع التعاقد', type: 'text', half: true },
    { key: 'talent', label: 'يحتاج ممثلين أو مواهب؟', type: 'text', half: true },
    { key: 'startWhen', label: 'متى يريد البدء', type: 'text', half: true },
    { key: 'details', label: 'وصف المشروع', type: 'textarea', search: true },
    { key: 'refLinks', label: 'أعمال تعجبه', type: 'textarea' },
    { key: 'proposalDue', label: 'موعد تسليم العرض المكتوب', type: 'datetime', half: true, help: 'يُضبط تلقائياً بعد ٤٨ ساعة من نقل الطلب إلى «استشارة تشخيصية»' },
    { key: 'proposalValue', label: 'قيمة العرض الشهرية (ر.س)', type: 'money', half: true, min: 0 },
    { key: 'lostReason', label: 'سبب عدم التعاقد', type: 'text', showIf: { field: 'status', in: ['lost'] } },
    { key: 'notes', label: 'ملاحظات الفريق', type: 'textarea', search: true },
    { key: 'page', label: 'أُرسل من', type: 'text', readonly: true },
  ],
}

/* ── Finance ────────────────────────────────────────────────────────── */

export const invoices: ModuleDef = {
  key: 'invoices',
  label: 'الفواتير',
  singular: 'فاتورة',
  newLabel: 'فاتورة جديدة',
  description: 'فواتير ضريبية متوافقة مع هيئة الزكاة والضريبة — مع رمز QR وطباعة A4.',
  icon: 'invoices',
  color: '#D98E04',
  titleField: 'number',
  subtitleField: 'client',
  statusField: 'status',
  numberPrefix: 'INV',
  defaultSort: { key: 'issueDate', dir: 'desc' },
  views: ['table', 'board'],
  permissions: { read: STAFF_ROLES, write: STAFF_ROLES },
  nav: true,
  group: 'finance',
  help: {
    what: 'تُنشئ الفاتورة، يحسب النظام الضريبة ١٥٪ والإجمالي، ويولّد رمز QR المطلوب من الهيئة. اطبعها أو احفظها PDF.',
    example: 'مثال: فاتورة INV-2026-0007 لمطعم الديوان: بند واحد ٩٬٠٠٠ ر.س + ضريبة ١٬٣٥٠ = ١٠٬٣٥٠ ر.س، مستحقة خلال ١٥ يوماً.',
    tips: ['غيّر الحالة إلى «مدفوعة» عند استلام المبلغ ليدخل في الإيرادات.'],
  },
  fields: [
    { key: 'number', label: 'رقم الفاتورة', type: 'text', readonly: true, table: true, search: true },
    { key: 'client', label: 'العميل', type: 'relation', relation: 'clients', required: true, table: true, half: true },
    { key: 'project', label: 'المشروع', type: 'relation', relation: 'projects', half: true },
    { key: 'status', label: 'الحالة', type: 'select', required: true, default: 'draft', table: true, options: [
      { value: 'draft', label: 'مسودة', color: '#6B7A99' },
      { value: 'sent', label: 'مرسلة', color: '#4C63C7' },
      { value: 'paid', label: 'مدفوعة', color: '#2E9E6B' },
      { value: 'overdue', label: 'متأخرة', color: '#C4504A' },
      { value: 'void', label: 'ملغاة', color: '#8A8F9E' },
    ] },
    { key: 'issueDate', label: 'تاريخ الإصدار', type: 'date', required: true, half: true, table: true },
    { key: 'dueDate', label: 'تاريخ الاستحقاق', type: 'date', half: true, table: true },
    { key: 'items', label: 'البنود', type: 'items', required: true },
    { key: 'discount', label: 'خصم (ر.س)', type: 'money', half: true, min: 0, default: 0 },
    { key: 'vatRate', label: 'ضريبة القيمة المضافة %', type: 'percent', half: true, default: 15, min: 0, max: 100 },
    { key: 'paymentMethod', label: 'طريقة الدفع', type: 'select', options: PAYMENT_METHODS, half: true, default: 'bank' },
    { key: 'paidAt', label: 'تاريخ السداد', type: 'date', half: true },
    { key: 'notes', label: 'ملاحظات تظهر على الفاتورة', type: 'textarea' },
  ],
}

export const expenses: ModuleDef = {
  key: 'expenses',
  label: 'المصروفات',
  singular: 'مصروف',
  newLabel: 'مصروف جديد',
  description: 'مصاريف الإنتاج والاشتراكات والإعلانات — لتعرف الربح الحقيقي لكل مشروع.',
  icon: 'expenses',
  color: '#C4504A',
  titleField: 'title',
  subtitleField: 'category',
  statusField: 'category',
  defaultSort: { key: 'date', dir: 'desc' },
  views: ['table'],
  permissions: { read: STAFF_ROLES, write: STAFF_ROLES },
  nav: true,
  group: 'finance',
  help: {
    what: 'كل ريال يخرج من الوكالة: تصوير، اشتراكات، إعلانات، مستقلون. اربطه بمشروع لتعرف ربح المشروع الصافي.',
    example: 'مثال: «إيجار استوديو — مطعم الديوان» ١٬٢٠٠ ر.س، تصنيف «إنتاج وتصوير».',
  },
  fields: [
    { key: 'title', label: 'البيان', type: 'text', required: true, table: true, search: true },
    { key: 'amount', label: 'المبلغ (ر.س)', type: 'money', required: true, half: true, table: true, min: 0 },
    { key: 'date', label: 'التاريخ', type: 'date', required: true, half: true, table: true },
    { key: 'category', label: 'التصنيف', type: 'select', required: true, default: 'production', table: true, options: [
      { value: 'production', label: 'إنتاج وتصوير', color: '#B0589E' },
      { value: 'ads', label: 'ميزانية إعلانات', color: '#4C63C7' },
      { value: 'software', label: 'اشتراكات وبرامج', color: '#1F8FB8' },
      { value: 'freelance', label: 'مستقلون', color: '#C47A4A' },
      { value: 'influencers', label: 'مدونون ومؤثرون', color: '#D98E04' },
      { value: 'office', label: 'تشغيلية', color: '#6B7A99' },
      { value: 'other', label: 'أخرى', color: '#8A8F9E' },
    ] },
    { key: 'project', label: 'المشروع', type: 'relation', relation: 'projects', half: true, table: true },
    { key: 'client', label: 'العميل', type: 'relation', relation: 'clients', half: true },
    { key: 'vendor', label: 'الجهة / المورد', type: 'text', half: true, search: true },
    { key: 'paymentMethod', label: 'طريقة الدفع', type: 'select', options: PAYMENT_METHODS, half: true },
    { key: 'receiptUrl', label: 'رابط الإيصال', type: 'url' },
    { key: 'notes', label: 'ملاحظات', type: 'textarea' },
  ],
}

/* ── System ─────────────────────────────────────────────────────────── */

export const team: ModuleDef = {
  key: 'team',
  label: 'الفريق',
  singular: 'عضو',
  newLabel: 'عضو جديد',
  description: 'أعضاء الفريق وصلاحياتهم — من يرى ماذا، ومن يعدّل ماذا.',
  icon: 'team',
  color: '#1F8FB8',
  titleField: 'name',
  subtitleField: 'title',
  statusField: 'role',
  defaultSort: { key: 'name', dir: 'asc' },
  views: ['table'],
  permissions: { read: ALL_ROLES, write: ADMIN_ONLY },
  nav: true,
  group: 'system',
  help: {
    what: 'حسابات الدخول للنظام. المدير يرى كل شيء، المشرف يرى كل شيء عدا الإعدادات، والعضو يرى المشاريع والمهام والمحتوى فقط (بدون المبيعات والمالية). طلبات الانضمام من صفحة الدخول تظهر هنا بانتظار موافقتك.',
    example: 'مثال: أضف «فهد — مصمم ومونتير» بصلاحية «عضو» بدون كلمة مرور ⟵ أرسل له رابط الدعوة على واتساب ⟵ يختار كلمة مروره ويدخل.',
    tips: ['نسي أحدهم كلمة مروره؟ افتح صفحته واضغط «رابط إعادة تعيين» وأرسله له.', 'غيّر كلمة مرورك من صفحتك (اضغط اسمك أسفل القائمة).'],
  },
  fields: [
    { key: 'name', label: 'الاسم', type: 'text', required: true, table: true, search: true },
    { key: 'email', label: 'البريد الإلكتروني (لتسجيل الدخول)', type: 'email', required: true, table: true, search: true },
    { key: 'role', label: 'الصلاحية', type: 'select', required: true, default: 'member', table: true, options: [
      { value: 'admin', label: 'مدير — كل شيء', color: '#C4504A' },
      { value: 'manager', label: 'مشرف — كل شيء عدا الإعدادات والفريق', color: '#D98E04' },
      { value: 'member', label: 'عضو — المشاريع والمهام والمحتوى', color: '#4C63C7' },
    ] },
    { key: 'title', label: 'المسمى الوظيفي', type: 'text', half: true, table: true, placeholder: 'مثال: مصمم جرافيك' },
    { key: 'phone', label: 'الجوال', type: 'phone', half: true },
    { key: 'active', label: 'الحساب مفعّل', type: 'boolean', half: true, default: true, table: true },
    { key: 'color', label: 'لون العضو', type: 'color', half: true, default: '#4C63C7' },
    { key: 'password', label: 'كلمة المرور (اختياري)', type: 'password', help: 'اتركها فارغة لترسل للعضو رابط دعوة يختار فيه كلمة مروره بنفسه (أفضل وأأمن). عند التعديل: فارغة = لا تغيير.' },
    { key: 'joinStatus', label: 'طلب الانضمام', type: 'select', readonly: true, table: true, options: [
      { value: 'pending', label: 'بانتظار الموافقة', color: '#D98E04' },
    ] },
  ],
}

/* ── Ad accounts (linked from Meta Business; numbers live in /portal/ads) ── */
export const adaccounts: ModuleDef = {
  key: 'adaccounts',
  label: 'الحسابات الإعلانية',
  singular: 'حساب إعلاني',
  newLabel: 'حساب إعلاني',
  description: 'الحسابات الإعلانية التي نديرها، ولأي عميل يتبع كل حساب، وميزانيته الشهرية وهدف التكلفة.',
  icon: 'meta',
  color: '#1877F2',
  titleField: 'name',
  subtitleField: 'client',
  statusField: 'status',
  defaultSort: { key: 'name', dir: 'asc' },
  views: ['table'],
  permissions: { read: STAFF_ROLES, write: STAFF_ROLES },
  nav: true,
  group: 'ads',
  help: {
    what: 'كل حساب إعلاني في Meta نتابع أداءه، مربوطاً بالعميل الذي يتبع له. الأرقام نفسها تظهر في «أداء الإعلانات».',
    example: 'مثال: حساب «مطعم الديوان — Meta» مربوط بعميل «مطعم الديوان»، ميزانيته الشهرية ١٢٬٠٠٠ ر.س، وهدفنا ألا تتجاوز تكلفة المحادثة ٨ ر.س — النظام ينبّهك إذا خرج عن ذلك.',
    tips: ['أسهل طريقة للإضافة: «أداء الإعلانات» ← «ربط Meta» ثم اختر الحسابات واربطها بالعملاء دفعة واحدة.', '«نوع النتيجة» على «تلقائي» يختار الأهم: مشتريات ثم عملاء محتملون ثم محادثات.'],
  },
  fields: [
    { key: 'name', label: 'اسم الحساب', type: 'text', required: true, table: true, search: true },
    { key: 'client', label: 'العميل', type: 'relation', relation: 'clients', half: true, table: true },
    { key: 'platform', label: 'المنصة', type: 'select', half: true, default: 'meta', table: true, options: [
      { value: 'meta', label: 'Meta (فيسبوك وإنستقرام)', color: '#1877F2' },
    ] },
    { key: 'externalId', label: 'رقم الحساب الإعلاني', type: 'text', required: true, half: true, search: true, placeholder: 'مثال: 123456789012345', help: 'من مدير الإعلانات — الرقم بعد act_' },
    { key: 'status', label: 'المتابعة', type: 'select', half: true, default: 'active', table: true, options: [
      { value: 'active', label: 'نتابعه', color: '#2E9E6B' },
      { value: 'paused', label: 'موقوف مؤقتاً', color: '#D98E04' },
      { value: 'archived', label: 'مؤرشف', color: '#6B7A99' },
    ] },
    { key: 'resultKind', label: 'نوع النتيجة', type: 'select', half: true, default: 'auto', options: [
      { value: 'auto', label: 'تلقائي (الأهم)' },
      { value: 'purchases', label: 'مشتريات' },
      { value: 'leads', label: 'عملاء محتملون' },
      { value: 'messages', label: 'محادثات (واتساب / رسائل)' },
      { value: 'landingViews', label: 'زيارات الصفحة' },
      { value: 'clicks', label: 'نقرات الرابط' },
      { value: 'installs', label: 'تثبيت تطبيق' },
      { value: 'reach', label: 'وصول' },
    ], help: 'ما الذي يعتبره هذا العميل «نتيجة»؟' },
    { key: 'monthlyBudget', label: 'الميزانية الشهرية', type: 'money', half: true, table: true, min: 0, help: 'لتنبيهك إذا كان الصرف أسرع أو أبطأ من المتفق عليه' },
    { key: 'targetCpr', label: 'هدف تكلفة النتيجة', type: 'money', half: true, min: 0, help: 'مثال: ألا تتجاوز تكلفة العميل المحتمل ٤٥ ر.س' },
    { key: 'notes', label: 'ملاحظات', type: 'textarea' },
  ],
}

export const modules: ModuleDef[] = [inquiries, clients, deals, interactions, projects, tasks, content, productions, invoices, expenses, adaccounts, team]

export const moduleMap: Record<string, ModuleDef> = Object.fromEntries(modules.map(m => [m.key, m]))

export function getModule(key: string): ModuleDef | undefined {
  return moduleMap[key]
}
