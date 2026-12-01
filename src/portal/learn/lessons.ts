/**
 * مركز التعلّم — the animated lessons.
 *
 * Each lesson is a short "video" played by <LessonPlayer>: a scripted mock of
 * the portal with a moving cursor, Saudi-dialect narration and subtitles.
 * A lesson is a list of beats; one beat = one narrated line + one action.
 *
 * This file is plain data with no imports so `scripts/learn-voice.mjs` can
 * read it directly (Node strips the types) to record the voice-over.
 * If you edit a `say` line, re-run `npm run learn:voice` — until you do, the
 * player shows that line as subtitles only (it never plays a stale recording).
 */

export type LearnScreen =
  | 'intro' | 'outro'
  | 'dashboard' | 'clients' | 'deals' | 'tasks' | 'invoice'
  | 'ads' | 'adsAccount' | 'connect' | 'report' | 'team'

export type Audience = 'all' | 'staff' | 'admin'

export type SceneValue = string | number | boolean | null

export interface Beat {
  /** Narration in Saudi dialect — spoken and shown as the subtitle. */
  say: string
  /** Optional spelling just for the voice engine (numbers in words, etc.). */
  voice?: string
  /** Short label for the progress-bar chapter marker. */
  chapter?: string
  /** Switch the stage to this screen at the start of the beat. */
  screen?: LearnScreen
  /** data-k of the element the cursor moves to (null hides the cursor). */
  cursor?: string | null
  /** Ring the cursor's target (or this key) with a soft spotlight. */
  focus?: string | null
  /** Show a click ripple once the cursor lands. */
  click?: boolean
  /** Type this text into values[field], character by character. */
  type?: { field: string; text: string }
  /** Drag the element `card` with the cursor, then commit `set`. */
  drag?: string
  /** Persistent screen values; applied after the click / drop. */
  set?: Record<string, SceneValue>
  /** Toast shown at the bottom of the stage. */
  toast?: string | null
  /** Minimum length of the beat in ms (on top of the narration). */
  min?: number
}

export interface Lesson {
  id: string
  title: string
  summary: string
  audience: Audience
  icon: string
  color: string
  /** Where "جرّبها بنفسك" takes you. */
  href: string
  /** Portal module keys this lesson belongs to (shows a "درس قصير" button there). */
  modules?: string[]
  beats: Beat[]
}

export const LESSONS: Lesson[] = [
  {
    id: 'tour',
    title: 'جولة سريعة في البوابة',
    summary: 'القائمة، البحث السريع، الجرس، ووضع الشرح — كل اللي تحتاجه في أول يوم.',
    audience: 'all',
    icon: 'sparkles',
    color: '#4C63C7',
    href: '/portal',
    beats: [
      { screen: 'intro', say: 'هلا والله! هذي جولة سريعة في بوابة هيمنة، وبعدها بتعرف توصل لأي شي بثواني.' },
      { screen: 'dashboard', chapter: 'لوحة التحكم', cursor: null, focus: 'kpis', say: 'أول ما تدخل تطلع لك لوحة التحكم. هنا ملخص يومك: الإيراد، والمهام المفتوحة، والعملاء النشطين.' },
      { chapter: 'القائمة', cursor: 'nav', focus: 'nav', say: 'وعلى اليمين القائمة، فيها كل الأقسام مرتبة: المبيعات، والعمل، والمالية، والفريق.' },
      { chapter: 'وضع الشرح', cursor: 'explain', click: true, set: { explain: true }, focus: 'kpis', say: 'لو فيه رقم مو واضح لك، فعّل وضع الشرح، ويطلع لك تحت كل رقم وش يعني ومثال عليه.' },
      { chapter: 'البحث السريع', cursor: 'search', click: true, set: { explain: false, palette: true }, focus: null, say: 'تبي توصل لشي بسرعة؟ اضغط البحث، أو كنترول مع حرف كاف، من أي صفحة.' },
      { cursor: 'q', type: { field: 'q', text: 'الديوان' }, say: 'اكتب اسم عميل أو مهمة أو رقم فاتورة، والنتيجة تطلع لك على طول.' },
      { chapter: 'التنبيهات', cursor: 'bell', click: true, set: { palette: false, q: '', bellOpen: true }, say: 'والجرس فوق يجمع لك كل شي يبي منك تصرّف: مهمة متأخرة، أو متابعة عميل، أو فاتورة ما انسددت.' },
      { chapter: 'الوضع الليلي', cursor: 'theme', click: true, set: { bellOpen: false, dark: true }, say: 'وتقدر تبدّل للوضع الليلي من زر القمر، والنظام يتذكّر اختيارك.' },
      { screen: 'outro', cursor: null, set: { dark: false }, say: 'كذا خلصنا الجولة! الحين جرّب بنفسك، ومركز التعلّم دايم موجود لو احتجته.' },
    ],
  },
  {
    id: 'client',
    title: 'أضف عميل جديد',
    summary: 'من زر «عميل جديد» إلى ملف كامل فيه الحالة ومصدر العميل ورقمه.',
    audience: 'staff',
    icon: 'clients',
    color: '#4C63C7',
    href: '/portal/clients',
    modules: ['clients'],
    beats: [
      { screen: 'intro', say: 'في هالدرس بنضيف عميل جديد للنظام، وما بياخذ منك أكثر من دقيقة.' },
      { screen: 'clients', chapter: 'قسم العملاء', cursor: 'nav-clients', click: true, say: 'افتح قسم العملاء من القائمة. هنا كل الشركات اللي نتعامل معها، الحاليين والمحتملين.' },
      { chapter: 'عميل جديد', cursor: 'new', click: true, set: { form: true }, say: 'واضغط زر عميل جديد.' },
      { cursor: 'f-name', type: { field: 'name', text: 'كوفي حرف' }, say: 'اكتب اسم العميل، مثلاً: كوفي حرف.' },
      { cursor: 'f-status', click: true, set: { status: 'عميل محتمل' }, say: 'واختر الحالة. دامه للحين يتفاوض معنا، خلّه عميل محتمل.' },
      { chapter: 'مصدر العميل', cursor: 'f-source', click: true, set: { source: 'تيك توك' }, say: 'ومن هنا حدد كيف وصل لنا. هالمعلومة تفرق، لأنها توريك أي قناة تجيب أفضل العملاء.' },
      { cursor: 'f-phone', type: { field: 'phone', text: '0551234567' }, say: 'وحط رقم الجوال، عشان تكلمه أو تراسله واتساب بضغطة وحدة.' },
      { chapter: 'الحفظ', cursor: 'save', click: true, set: { form: false, saved: true }, toast: 'تم حفظ العميل', say: 'واضغط حفظ. وخلاص، العميل صار في القائمة.' },
      { cursor: 'row-new', focus: 'row-new', toast: null, say: 'ولما تضغط على اسمه، تشوف مشاريعه وفواتيره وكل تواصل معه في صفحة وحدة.' },
      { screen: 'outro', cursor: null, say: 'سهلة صح؟ الحين دورك، أضف أول عميل لك.' },
    ],
  },
  {
    id: 'deals',
    title: 'فرصة بيع من أول اتصال لين الكسب',
    summary: 'اسحب الفرصة بين المراحل وشوف الإيراد المتوقّع يتغيّر — والعميل يصير نشط تلقائياً.',
    audience: 'staff',
    icon: 'deals',
    color: '#1F8FB8',
    href: '/portal/deals',
    modules: ['deals', 'interactions'],
    beats: [
      { screen: 'intro', say: 'خلنا نتابع فرصة بيع من أول اتصال، لين ما نقفلها ونكسب العميل.' },
      { screen: 'deals', chapter: 'بطاقة الفرصة', cursor: null, focus: 'card-deal', set: { dealStage: 'contacted' }, say: 'كل فرصة عبارة عن بطاقة. هذي مثلاً: باقة ريلز شهرية لكوفي حرف، بقيمة ستة آلاف ريال.' },
      { chapter: 'الإيراد المتوقّع', focus: 'forecast', say: 'وفوق الإيراد المتوقّع. النظام يحسبه من قيمة كل فرصة، واحتمال فوزها حسب مرحلتها.' },
      { cursor: 'card-deal', focus: null, say: 'وكل ما تقدّمتوا خطوة، اسحب البطاقة للمرحلة اللي بعدها.' },
      { chapter: 'الاجتماع', cursor: 'col-meeting', drag: 'card-deal', set: { dealStage: 'meeting' }, say: 'سوّيتوا اجتماع؟ اسحبها لعمود الاجتماع، وشوف الإيراد المتوقّع كيف زاد.' },
      { chapter: 'الكسب', cursor: 'col-won', drag: 'card-deal', set: { dealStage: 'won' }, say: 'ولما يوافق العميل ويوقّع، اسحبها لعمود مكسوبة.' },
      { cursor: null, set: { celebrate: true }, toast: 'كوفي حرف صار عميل نشط', say: 'مبروك! والنظام تلقائياً يحوّل العميل إلى نشط، عشان تفتح له مشروع على طول.' },
      { screen: 'outro', toast: null, set: { celebrate: false }, say: 'الحين جرّب تحرّك فرصة من فرصك الحقيقية.' },
    ],
  },
  {
    id: 'tasks',
    title: 'المهام: من الاستلام لين التقييم',
    summary: 'حرّك مهمتك بين الأعمدة، وشوف كيف المشرف يقيّمها بالنجوم.',
    audience: 'all',
    icon: 'tasks',
    color: '#2E9E6B',
    href: '/portal/tasks',
    modules: ['tasks', 'projects'],
    beats: [
      { screen: 'intro', say: 'هالدرس لكل الفريق: كيف تمشي مهمتك من أول ما تستلمها، لين تخلص وتنقيّم.' },
      { screen: 'tasks', chapter: 'لوحة المهام', cursor: null, focus: 'card-task', set: { taskCol: 'todo' }, say: 'هذي لوحة المهام. كل عمود مرحلة، وكل بطاقة مهمة عليها اسم المسؤول وموعد التسليم.' },
      { chapter: 'جارٍ العمل', cursor: 'card-task', focus: null, say: 'بديت تشتغل عليها؟' },
      { cursor: 'col-doing', drag: 'card-task', set: { taskCol: 'doing' }, say: 'اسحبها لعمود جارٍ العمل، عشان الكل يعرف إنك ماسكها.' },
      { chapter: 'للمراجعة', cursor: 'col-review', drag: 'card-task', set: { taskCol: 'review' }, say: 'خلصت؟ حطها في للمراجعة، ومشرفك يوصله تنبيه إنها جاهزة.' },
      { cursor: 'col-done', drag: 'card-task', set: { taskCol: 'done' }, say: 'ولما يعتمدها المشرف، تنتقل لمكتملة.' },
      { chapter: 'التقييم', cursor: 'card-task', click: true, set: { rate: true }, say: 'بعدها المشرف يفتح المهمة ويقيّمها.' },
      { cursor: 'star-5', click: true, set: { stars: 5 }, say: 'من نجمة لخمس نجوم. خمس يعني ممتاز وفي الوقت.' },
      { cursor: 'f-note', type: { field: 'note', text: 'مونتاج نظيف وتسليم قبل الموعد' }, say: 'ويكتب ملاحظة قصيرة: وش كان حلو، ووش يتحسّن المرة الجاية.' },
      { cursor: 'save', click: true, set: { rate: false, rated: true }, toast: 'تم حفظ التقييم', say: 'ومتوسط تقييمك يطلع في لوحة الفريق. يعني شغلك الحلو ما يضيع.' },
      { screen: 'outro', toast: null, cursor: null, say: 'يلا، افتح مهامك وحرّك أول بطاقة.' },
    ],
  },
  {
    id: 'invoice',
    title: 'أصدر فاتورة ضريبية',
    summary: 'بند وسعر — والضريبة ١٥٪ ورمز QR يُحسبان لحالهم. وبعدين تابع السداد.',
    audience: 'staff',
    icon: 'invoices',
    color: '#D98E04',
    href: '/portal/invoices',
    modules: ['invoices', 'expenses'],
    beats: [
      { screen: 'intro', say: 'بنطلع فاتورة ضريبية كاملة، والنظام يحسب لك الضريبة ورمز الكيو آر تلقائياً.' },
      { screen: 'invoice', chapter: 'العميل', cursor: 'f-client', click: true, set: { client: 'مطعم الديوان' }, say: 'اختر العميل، وبياناته ورقمه الضريبي ينسحبون من ملفه.' },
      { chapter: 'البنود', cursor: 'f-item', type: { field: 'item', text: 'إدارة حسابات التواصل — ديسمبر' }, say: 'أضف البند: وش الخدمة اللي قدمناها.' },
      { cursor: 'f-price', type: { field: 'price', text: '12000' }, say: 'والسعر، مثلاً: اثنعش ألف ريال.', voice: 'والسعر، مثلاً: اثنا عشر ألف ريال.' },
      { chapter: 'الضريبة', cursor: null, focus: 'totals', say: 'شوف تحت: ضريبة القيمة المضافة خمسطعش بالمية انحسبت، والإجمالي جاهز.', voice: 'شوف تحت: ضريبة القيمة المضافة، خمسة عشر بالمية، انحسبت، والإجمالي جاهز.' },
      { focus: 'qr', say: 'ورمز الكيو آر حق هيئة الزكاة طلع تلقائياً على الفاتورة.' },
      { chapter: 'متابعة السداد', cursor: 'f-status', focus: null, click: true, set: { invStatus: 'sent' }, say: 'لما ترسلها للعميل، غيّر حالتها لمرسلة.' },
      { cursor: 'f-status', click: true, set: { invStatus: 'paid' }, toast: 'الفاتورة مدفوعة', say: 'ولما يحوّل المبلغ، خلّها مدفوعة. وإذا تأخر السداد، الجرس ينبّهك.' },
      { cursor: 'print', click: true, toast: null, say: 'وتقدر تطبعها أو تحفظها بي دي إف من زر الطباعة.' },
      { screen: 'outro', cursor: null, say: 'جرّب الحين، وأصدر أول فاتورة من النظام.' },
    ],
  },
  {
    id: 'ads',
    title: 'اقرأ أداء الإعلانات في دقيقة',
    summary: 'المجموع، التنبيهات، بطاقة كل عميل، وصفحة الحساب بالخلاصة والحملات.',
    audience: 'staff',
    icon: 'megaphone',
    color: '#1877F2',
    href: '/portal/ads',
    modules: ['adaccounts'],
    beats: [
      { screen: 'intro', say: 'قسم أداء الإعلانات يجمع لك كل الحسابات الإعلانية لعملائنا في شاشة وحدة.' },
      { screen: 'ads', chapter: 'المجموع', cursor: null, focus: 'totals', say: 'فوق المجموع: كم صرفنا، وكم نتيجة جبنا، والسهم يقارن بالفترة اللي قبلها.' },
      { chapter: 'الفترة', cursor: 'range', click: true, focus: null, set: { range: 'آخر ٣٠ يوم' }, say: 'ومن هنا تختار الفترة: آخر أسبوع، أو آخر شهر، أو الشهر الماضي كامل.' },
      { chapter: 'يحتاج انتباهك', cursor: null, focus: 'alerts', say: 'وهنا الأهم: يحتاج انتباهك. النظام يرتّب لك المشاكل من الأخطر، مثل حساب وقف صرفه، أو تكلفة ارتفعت.' },
      { chapter: 'بطاقة العميل', focus: 'acc-1', say: 'وكل عميل له بطاقة: الصرف، والنتائج، وتكلفة النتيجة. الأخضر يعني أحسن من قبل، والأحمر يعني أسوأ.' },
      { cursor: 'acc-1', focus: null, click: true, say: 'واضغط على أي حساب عشان تدخل في التفاصيل.' },
      { screen: 'adsAccount', chapter: 'الخلاصة', cursor: null, focus: 'summary', say: 'أول شي تشوفه الخلاصة: فقرة بالعربي تشرح وش صار في الفترة، بكلام بسيط.' },
      { chapter: 'الحملات', focus: 'camp-1', say: 'وتحت الحملات. كل حملة مكتوب عندها، هل هي أرخص أو أغلى من متوسط الحساب.' },
      { chapter: 'أفضل الإعلانات', focus: 'topad', say: 'وأفضل الإعلانات بصورها، والأكفأ عليه علامة، عشان تعرف وش تكرر.' },
      { screen: 'outro', focus: null, say: 'افتح أداء الإعلانات، وشوف وش يحتاج انتباهك اليوم.' },
    ],
  },
  {
    id: 'meta',
    title: 'اربط حساب Meta Business',
    summary: 'مرة وحدة بس: مفتاح وصول، تحقّق، واربط كل حساب إعلاني بعميله.',
    audience: 'admin',
    icon: 'meta',
    color: '#1877F2',
    href: '/portal/ads/connect',
    beats: [
      { screen: 'intro', say: 'هالخطوة تسويها مرة وحدة بس: نربط النظام بحساب ميتا بزنس، عشان الأرقام تنسحب لحالها.' },
      { screen: 'connect', chapter: 'الخطوات', cursor: null, focus: 'steps', say: 'الصفحة فيها خمس خطوات مشروحة بالترتيب: تسوّي تطبيق في ميتا، وبعدين مستخدم نظام.' },
      { focus: 'step-3', say: 'وتعطي المستخدم صلاحية على حسابات العملاء الإعلانية، بصلاحية عرض الأداء بس.' },
      { focus: 'step-4', say: 'وتطلع مفتاح ما ينتهي، فيه صلاحيتين: قراءة الإعلانات، وإدارة البزنس.' },
      { chapter: 'المفتاح', cursor: 'token', focus: null, type: { field: 'token', text: 'EAAG7xQ2mZBkBO4hR9vT1cLpWnY8sKdF3aZq' }, say: 'انسخ المفتاح وألصقه هنا.' },
      { cursor: 'verify', click: true, set: { verified: true }, say: 'واضغط تحقّق واحفظ. النظام يتأكد من ميتا قبل لا يحفظ أي شي.' },
      { chapter: 'ربط الحسابات', cursor: null, focus: 'acc-pick', say: 'وتطلع لك كل الحسابات الإعلانية، والنظام يقترح لأي عميل يتبع كل حساب، من الاسم.' },
      { cursor: 'link-save', focus: null, click: true, set: { linked: true }, toast: 'تم ربط ٣ حسابات', say: 'راجع الاقتراحات واضغط ربط. وخلاص، الأرقام صارت تتحدث لحالها.' },
      { cursor: null, focus: 'safe', toast: null, say: 'وللعلم: النظام يقرأ الأرقام بس، ما يقدر يعدّل أو يوقف أي إعلان، والمفتاح محفوظ مشفّر.' },
      { screen: 'outro', focus: null, say: 'جاهز؟ افتح صفحة الربط وامشِ مع الخطوات.' },
    ],
  },
  {
    id: 'report',
    title: 'تقرير العميل الشهري',
    summary: 'اختر الشهر، اطلع التقرير، احفظه PDF وأرسله على الواتساب.',
    audience: 'staff',
    icon: 'print',
    color: '#B0589E',
    href: '/portal/ads',
    beats: [
      { screen: 'intro', say: 'تبي ترسل للعميل تقرير شهري مرتّب؟ هذا أسهل شي.' },
      { screen: 'adsAccount', chapter: 'الفترة', cursor: 'range', click: true, set: { range: 'الشهر الماضي' }, say: 'من صفحة حساب العميل، اختر الفترة: الشهر الماضي.' },
      { chapter: 'التقرير', cursor: 'report', click: true, say: 'واضغط تقرير العميل.' },
      { screen: 'report', cursor: null, focus: 'report-page', say: 'يطلع لك تقرير بصفحة وحدة: فيه شعارنا، والأرقام الأساسية، والمقارنة بالشهر اللي قبله.' },
      { chapter: 'PDF', cursor: 'pdf', focus: null, click: true, say: 'اضغط طباعة، واختر حفظ بصيغة بي دي إف.' },
      { cursor: null, set: { saved: true }, toast: 'التقرير جاهز للإرسال', say: 'وأرسله للعميل على الواتساب. تقرير احترافي، بدقيقة وحدة.' },
      { screen: 'outro', toast: null, say: 'جرّبها مع أول عميل عندك هالشهر.' },
    ],
  },
  {
    id: 'team',
    title: 'أضف عضو للفريق وأرسل له دعوة',
    summary: 'عضو جديد، صلاحيته، ورابط دعوة يدخل منه بنفسه.',
    audience: 'admin',
    icon: 'userPlus',
    color: '#1F8FB8',
    href: '/portal/team',
    modules: ['team'],
    beats: [
      { screen: 'intro', say: 'بنضيف عضو جديد للفريق، ونرسل له رابط يدخل منه بنفسه.' },
      { screen: 'team', chapter: 'عضو جديد', cursor: 'new', click: true, set: { form: true }, say: 'من قسم الفريق، اضغط عضو جديد.' },
      { cursor: 'f-name', type: { field: 'name', text: 'ريم العتيبي' }, say: 'اكتب الاسم.' },
      { cursor: 'f-email', type: { field: 'email', text: 'reem@himna.sa' }, say: 'والإيميل.' },
      { chapter: 'الصلاحية', cursor: 'f-role', click: true, set: { role: 'عضو' }, say: 'واختر الصلاحية. العضو يشوف شغله ومهامه، والمشرف يشوف المبيعات والأرقام.' },
      { chapter: 'رابط الدعوة', cursor: 'save', click: true, set: { form: false, invite: true }, say: 'احفظ بدون كلمة مرور، والنظام يجهّز لك رابط دعوة.' },
      { cursor: 'wa', click: true, say: 'أرسله لها على الواتساب، وهي تختار كلمة مرورها وتدخل.' },
      { cursor: null, focus: 'invite-note', say: 'والرابط يشتغل مرة وحدة بس، وينتهي بعد ثلاث أيام، عشان الأمان.' },
      { screen: 'outro', focus: null, say: 'الحين ادعُ أول عضو من فريقك.' },
    ],
  },
]

export const AUDIENCE_LABEL: Record<Audience, string> = { all: 'لكل الفريق', staff: 'للمشرفين', admin: 'للمدير' }

export function canSee(audience: Audience, role: string): boolean {
  if (audience === 'all') return true
  if (audience === 'staff') return role === 'admin' || role === 'manager'
  return role === 'admin'
}

/** Words spoken for a beat (voice override, else the subtitle). */
export function spoken(b: Beat): string {
  return (b.voice ?? b.say).trim()
}

/** FNV-1a — ties a recording to the exact words it says. */
export function voiceHash(text: string): string {
  let h = 0x811c9dc5
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return h.toString(36)
}
