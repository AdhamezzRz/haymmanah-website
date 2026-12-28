/**
 * Production department page (/services/production) — content model + seed.
 *
 * The seed is what the page shows until the team edits it in the portal's
 * website studio (it becomes the studio's "page" document on first run).
 * Anything left empty here (results, equipment, department email, an FAQ
 * without an answer) is simply not rendered — never fill it with guesses.
 */

export interface ProdVideo { video: string; poster: string }

export interface ProdService {
  title: string
  text: string
  /** Icon key, see PROD_ICONS. */
  icon: string
}

export interface ProdStep { title: string; text: string }

export interface ProdPhase {
  title: string
  subtitle: string
  steps: ProdStep[]
  outputs: string
}

export interface ProdReel extends ProdVideo {
  client: string
  sector: string
  /** Case study this clip comes from — the card links to it. */
  workSlug?: string
}

export interface ProdPackage {
  id: string
  label: string
  name: string
  /** SAR per month, before VAT. `to` empty = "from {from}". Both empty = `priceText`. */
  priceFrom?: number
  priceTo?: number
  priceText?: string
  priceNote: string
  featured?: boolean
  badge?: string
  features: string[]
  cta: string
  /** The open-ended "custom package" card — styled differently, links to the plain form. */
  custom?: boolean
}

export interface ProdWork {
  workSlug?: string
  client: string
  /** What we produced, e.g. "فيديو تعريفي لعيادة تجميل". */
  kind: string
  /** Only a result the client actually got — leave empty otherwise. */
  result?: string
  image?: string
}

/** One finished piece in the department's portfolio (always click-to-play, with sound). */
export interface ProdPortfolioItem extends ProdVideo {
  title: string
  /** Shown only when we know it — never guessed. */
  client?: string
  workSlug?: string
}

export interface ProdCategory {
  id: string
  label: string
  items: ProdPortfolioItem[]
}

export interface ProductionPage {
  slug: 'production'
  hero: { eyebrow: string; title: string; highlight: string; lead: string; ctaPrimary: string; ctaSecondary: string }
  /** Full showreel (plays with sound on click). */
  showreel?: ProdVideo
  /** Silent B-roll mosaic in the hero — footage with no identifiable people only. */
  wall: ProdVideo[]
  services: { title: string; items: ProdService[] }
  identity: { show: boolean; badge: string; title: string; text: string; linkLabel: string; href: string }
  journey: { title: string; lead: string; phases: ProdPhase[] }
  reels: { title: string; lead: string; items: ProdReel[] }
  /** «أعمال قسم التصوير» — the full portfolio, filterable by category. Empty categories are hidden. */
  portfolio: { title: string; lead: string; categories: ProdCategory[] }
  quality: { title: string; stages: string[]; checks: string[]; equipment: string }
  packages: { title: string; lead: string; items: ProdPackage[]; notes: string[] }
  works: { title: string; items: ProdWork[] }
  faqs: { q: string; a: string }[]
  cta: { title: string; button: string }
  contact: { whatsapp: string; email: string }
  /** Options of the custom-package request form. */
  form: {
    title: string
    lead: string
    sectors: string[]
    services: string[]
    reels: string[]
    photos: string[]
    locations: string[]
    budgets: string[]
    starts: string[]
    contactTimes: string[]
    after: ProdStep[]
    notes: string[]
  }
  seo: { title: string; description: string }
}

export const PRODUCTION_PATH = '/services/production'
export const PRODUCTION_FORM_PATH = '/services/production/custom'

export const PROD_ICONS: Record<string, string> = {
  ad: 'فيديو إعلاني',
  camera: 'كاميرا',
  reels: 'ريلز',
  motion: 'موشن',
  podcast: 'بودكاست',
  event: 'فعالية',
  people: 'أشخاص',
  script: 'سيناريو',
}

export const productionSeed: ProductionPage = {
  slug: 'production',
  hero: {
    eyebrow: 'قسم الإنتاج',
    title: 'محتوى مصوَّر',
    highlight: 'بمعايير إنتاج احترافية',
    lead: 'نخطط ونصوّر ونمنتج محتوى علامتك في الرياض — بفريق ومعدات وخطة معتمدة قبل أول لقطة، وتسليم جاهز لكل منصة.',
    ctaPrimary: 'احجز استشارة إنتاج',
    ctaSecondary: 'شاهد الباقات',
  },
  wall: [
    { video: '/work/asala-al-khaleej/video/reel.mp4', poster: '/work/asala-al-khaleej/video/poster.jpg' },
    { video: '/work/roza-restaurant/video/reel.mp4', poster: '/work/roza-restaurant/video/poster.jpg' },
    { video: '/work/abjadiya-cafe/video/reel.mp4', poster: '/work/abjadiya-cafe/video/poster.jpg' },
    { video: '/work/zeebart/video/reel.mp4', poster: '/work/zeebart/video/poster.jpg' },
    { video: '/work/riyadh-hospital/video/reel.mp4', poster: '/work/riyadh-hospital/video/poster.jpg' },
  ],
  services: {
    title: 'خدمات الإنتاج',
    items: [
      { icon: 'ad', title: 'فيديو إعلاني وتجاري', text: 'إعلانات قصيرة مبنية على فكرة واضحة وخطّاف في أول ثانيتين، مصممة للحملات المدفوعة على ميتا وتيك توك وسناب.' },
      { icon: 'camera', title: 'تصوير فوتوغرافي', text: 'صور منتجات وأطباق وأماكن وفرق عمل بإضاءة مدروسة وألوان متسقة مع هويتك، جاهزة للمتجر والمنصات.' },
      { icon: 'reels', title: 'ريلز ومحتوى للمنصات', text: 'ريلز عمودية بإيقاع سريع ونصوص على الشاشة، تُنتج شهرياً وفق تقويم محتوى معتمد.' },
      { icon: 'motion', title: 'موشن جرافيك', text: 'رسوم متحركة تشرح خدمتك أو عرضك في ثوانٍ — حين لا تكفي الكاميرا وحدها.' },
      { icon: 'podcast', title: 'بودكاست', text: 'تجهيز وتصوير بأكثر من كاميرا وصوت نقي، مع مقاطع قصيرة مقتطعة لكل حلقة.' },
      { icon: 'event', title: 'تغطية فعاليات', text: 'تصوير الافتتاحات والمناسبات والمعارض، وتسليم مقاطع سريعة للنشر في اليوم نفسه عند الطلب.' },
    ],
  },
  identity: {
    show: true,
    badge: 'ضمن رحلة الهوية البصرية',
    title: 'تصميم الهوية البصرية',
    text: 'مرحلة التصميم والجودة، بعد استراتيجية قسم التسويق.',
    linkLabel: 'الرحلة الكاملة',
    href: '/services/brand-identity',
  },
  journey: {
    title: 'رحلة الإنتاج من الفكرة إلى التسليم',
    lead: 'ثلاث مراحل واضحة، وكل مرحلة لها مخرجات تراجعها وتعتمدها.',
    phases: [
      {
        title: 'ما قبل الإنتاج',
        subtitle: 'التخطيط، ويُعتمد منك قبل التصوير',
        steps: [
          { title: 'الموجز والأهداف', text: 'نفهم الجمهور وهدف كل محتوى بالاستناد إلى استراتيجية التسويق' },
          { title: 'الأفكار وتقويم المحتوى', text: 'أفكار شهرية وجدول نشر حسب المنصة' },
          { title: 'السيناريو وقائمة اللقطات', text: 'نص كل مقطع وترتيب اللقطات ومدتها' },
          { title: 'الستوري بورد', text: 'رسم مبسّط للمشاهد في الأعمال الإعلانية والتعريفية' },
          { title: 'الاستكشاف والتصاريح', text: 'معاينة المواقع وتأمين الأذونات' },
          { title: 'الفريق والمعدات والمواهب', text: 'اختيار الطاقم وتجهيز المعدات وإعداد جدول يوم التصوير' },
          { title: 'الاعتماد', text: 'تراجع الخطة وتوافق عليها قبل التصوير' },
        ],
        outputs: 'موجز معتمد، سيناريو وقائمة لقطات، جدول يوم التصوير',
      },
      {
        title: 'الإنتاج',
        subtitle: 'التصوير والتنفيذ في الموقع',
        steps: [
          { title: 'طاقم التصوير', text: 'مصور ومساعد ومسؤول صوت حسب نوع العمل' },
          { title: 'تجهيز الموقع', text: 'ترتيب المكان والإضاءة وزوايا الكاميرا قبل البدء' },
          { title: 'التصوير حسب الخطة', text: 'التزام بقائمة اللقطات والستوري بورد المعتمدة' },
          { title: 'تسجيل الصوت', text: 'صوت نقي بميكروفونات مناسبة للموقع' },
          { title: 'توجيه الأشخاص', text: 'إدارة الأداء أمام الكاميرا للمواهب والعملاء' },
          { title: 'مراجعة اللقطات في الموقع', text: 'نتأكد من الإضاءة والتركيز والصوت قبل المغادرة' },
          { title: 'النسخ الاحتياطي', text: 'نسخ الملفات فوراً على أكثر من وسيط' },
        ],
        outputs: 'المواد الخام مرتبة ومحفوظة',
      },
      {
        title: 'ما بعد الإنتاج',
        subtitle: 'من المواد الخام إلى العمل النهائي',
        steps: [
          { title: 'تنظيم المواد', text: 'استلام الملفات وفرزها ومزامنة الصوت' },
          { title: 'المونتاج', text: 'بناء القصة والإيقاع وفق السيناريو' },
          { title: 'التصحيح اللوني', text: 'ألوان متسقة مع هوية العميل' },
          { title: 'الصوت والموسيقى', text: 'تنظيف الصوت وموسيقى مرخصة' },
          { title: 'العناوين والترجمة النصية', text: 'نصوص على الشاشة وترجمة عند الحاجة' },
          { title: 'المراجعة الداخلية', text: 'فحص الجودة قبل أن يصلك العمل' },
          { title: 'التعديلات والتسليم', text: 'جولات تعديل حسب الباقة، وتسليم بصيغة كل منصة' },
        ],
        outputs: 'الفيديوهات والصور بالصيغ النهائية',
      },
    ],
  },
  reels: {
    title: 'من إنتاجنا',
    lead: 'مقاطع من أعمال القسم لعملاء من قطاعات مختلفة',
    items: [
      { video: '/work/vilon-clinic/video-spotlight/reel.mp4', poster: '/work/vilon-clinic/video-spotlight/poster.jpg', client: 'فيلون كلينك', sector: 'عيادات', workSlug: 'vilon-clinic' },
      { video: '/work/riyadh-hospital/video-spotlight/reel.mp4', poster: '/work/riyadh-hospital/video-spotlight/poster.jpg', client: 'مستشفى الرياض', sector: 'مستشفيات', workSlug: 'riyadh-hospital' },
      { video: '/work/roza-restaurant/video-2/reel.mp4', poster: '/work/roza-restaurant/video-2/poster.jpg', client: 'مطعم حديقة روزا', sector: 'مطاعم', workSlug: 'roza-restaurant' },
      { video: '/work/asala-al-khaleej/video-2/reel.mp4', poster: '/work/asala-al-khaleej/video-2/poster.jpg', client: 'أصالة الخليج', sector: 'سيارات', workSlug: 'asala-al-khaleej' },
    ],
  },
  portfolio: {
    title: 'أعمال قسم التصوير',
    lead: 'أعمال صوّرها وأنتجها فريقنا لعملاء في مجالات مختلفة — اختر المجال واضغط على أي عمل لمشاهدته بالصوت.',
    categories: [
      { id: 'food', label: 'مطاعم ومقاهي', items: [
        { video: '/portfolio/food/thalon-1/reel.mp4', poster: '/portfolio/food/thalon-1/poster.jpg', title: 'ريل حلويات بلقطات قريبة', client: 'ثالون كافيه' },
        { video: '/portfolio/food/thalon-3/reel.mp4', poster: '/portfolio/food/thalon-3/poster.jpg', title: 'تحضير القهوة المختصة', client: 'ثالون كافيه' },
        { video: '/portfolio/food/marasim/reel.mp4', poster: '/portfolio/food/marasim/poster.jpg', title: 'ريل مطبخ ومندي', client: 'مائدة المراسيم' },
        { video: '/portfolio/food/areeq-84/reel.mp4', poster: '/portfolio/food/areeq-84/poster.jpg', title: 'محانذ على الحطب', client: 'مطابخ ومحانذ العريق' },
        { video: '/portfolio/food/bakkar-7/reel.mp4', poster: '/portfolio/food/bakkar-7/poster.jpg', title: 'تحضير الأطباق في المطبخ', client: 'مطعم بكار' },
      ] },
      { id: 'cars', label: 'سيارات', items: [
        { video: '/portfolio/cars/zeebart/reel.mp4', poster: '/portfolio/cars/zeebart/poster.jpg', title: 'فيلم قصة العلامة', client: 'زيبارت Ziebart', workSlug: 'zeebart' },
        { video: '/portfolio/cars/skyfall-3/reel.mp4', poster: '/portfolio/cars/skyfall-3/poster.jpg', title: 'عرض اليوم الوطني لأفلام الحماية', client: 'سكايفول Skyfol' },
        { video: '/portfolio/cars/automask/reel.mp4', poster: '/portfolio/cars/automask/poster.jpg', title: 'شرح أفلام الحماية والنانو', client: 'أوتو ماسك' },
        { video: '/portfolio/cars/fahs-q/reel.mp4', poster: '/portfolio/cars/fahs-q/poster.jpg', title: 'إعلان خدمة فحص السيارات', client: 'فحص كيو' },
        { video: '/portfolio/cars/camry/reel.mp4', poster: '/portfolio/cars/camry/poster.jpg', title: 'تركيب حماية لسيارة تويوتا كامري' },
      ] },
      { id: 'clinics', label: 'عيادات ومراكز طبية', items: [
        { video: '/portfolio/clinics/riyadh-hospital/reel.mp4', poster: '/portfolio/clinics/riyadh-hospital/poster.jpg', title: 'فيديو تعريفي بأطباء المستشفى', client: 'مستشفى الرياض', workSlug: 'riyadh-hospital' },
        { video: '/portfolio/clinics/cosmetic/reel.mp4', poster: '/portfolio/clinics/cosmetic/poster.jpg', title: 'ريل خدمات التجميل', client: 'سمارا كوزمتيك كلينك', workSlug: 'samara-clinic' },
        { video: '/portfolio/clinics/symphony/reel.mp4', poster: '/portfolio/clinics/symphony/poster.jpg', title: 'جولة داخل العيادة', client: 'سيمفوني كلينيك', workSlug: 'symphony-clinic' },
        { video: '/portfolio/clinics/baseem/reel.mp4', poster: '/portfolio/clinics/baseem/poster.jpg', title: 'مقابلة مع الطبيب', client: 'بسيم الطبي' },
        { video: '/portfolio/clinics/dental-house/reel.mp4', poster: '/portfolio/clinics/dental-house/poster.jpg', title: 'إعلان قصصي لعيادة أسنان', client: 'Dental House' },
      ] },
      { id: 'realestate', label: 'عقارات ومقاولات', items: [
        { video: '/portfolio/realestate/invest-1/reel.mp4', poster: '/portfolio/realestate/invest-1/poster.jpg', title: 'جولة داخل وحدة سكنية فاخرة', client: 'LVH INVEST', workSlug: 'lvh-invest' },
        { video: '/portfolio/realestate/rose-town/reel.mp4', poster: '/portfolio/realestate/rose-town/poster.jpg', title: 'تجربة الإقامة في الشقق المفروشة', client: 'روز تاون للشقق المفروشة', workSlug: 'rose-town' },
        { video: '/portfolio/realestate/alam-dhil/reel.mp4', poster: '/portfolio/realestate/alam-dhil/poster.jpg', title: 'تنفيذ السواتر في الموقع', client: 'شركة اسس عالم الظل', workSlug: 'asas-alam-aldhil' },
      ] },
      { id: 'events', label: 'فعاليات', items: [
        { video: '/portfolio/events/radiance/reel.mp4', poster: '/portfolio/events/radiance/poster.jpg', title: 'حفل افتتاح العيادة', client: 'رادينس بيوتي كلينيك', workSlug: 'radiance-clinic' },
        { video: '/portfolio/events/riaya/reel.mp4', poster: '/portfolio/events/riaya/poster.jpg', title: 'تغطية فعالية في المستشفى', client: 'مستشفى الرعاية الطبية' },
        { video: '/portfolio/events/tala/reel.mp4', poster: '/portfolio/events/tala/poster.jpg', title: 'ديكورات وتنسيق المناسبات', client: 'تالا إيفنت', workSlug: 'tala-events' },
        { video: '/portfolio/events/event-4/reel.mp4', poster: '/portfolio/events/event-4/poster.jpg', title: 'تغطية فعالية رسمية' },
      ] },
      { id: 'podcast', label: 'بودكاست', items: [
        { video: '/portfolio/podcast/ep3/reel.mp4', poster: '/portfolio/podcast/ep3/poster.jpg', title: 'مقتطف من حلقة — نسخة عمودية للمنصات' },
      ] },
      { id: 'shows', label: 'برامج ويوتيوب', items: [
      ] },
      { id: 'docs', label: 'وثائقيات', items: [
      ] },
      { id: 'music', label: 'فيديو كليب', items: [
      ] },
      { id: 'short', label: 'أفلام قصيرة', items: [
        { video: '/portfolio/short/peace/reel.mp4', poster: '/portfolio/short/peace/poster.jpg', title: 'السلام أصل الحياة' },
        { video: '/portfolio/short/domestic/reel.mp4', poster: '/portfolio/short/domestic/poster.jpg', title: 'العنف الأسري — فيلم توعوي' },
      ] },
      { id: 'product', label: 'إعلانات منتجات وأماكن', items: [
        { video: '/portfolio/product/gg-1/reel.mp4', poster: '/portfolio/product/gg-1/poster.jpg', title: 'إعلان مركز ترفيه — البولينغ', client: 'GG جالاكتيك جيمز', workSlug: 'gg-gaming' },
        { video: '/portfolio/product/gg-2/reel.mp4', poster: '/portfolio/product/gg-2/poster.jpg', title: 'إعلان مركز ترفيه — الألعاب', client: 'GG جالاكتيك جيمز', workSlug: 'gg-gaming' },
      ] },
      { id: 'bloggers', label: 'بلوقرز', items: [
        { video: '/portfolio/bloggers/b-1514/reel.mp4', poster: '/portfolio/bloggers/b-1514/poster.jpg', title: 'تجربة الأطباق مع مدوّنة', client: 'حملة مدونين — حديقة روزا', workSlug: 'roza-bloggers' },
        { video: '/portfolio/bloggers/b-1742/reel.mp4', poster: '/portfolio/bloggers/b-1742/poster.jpg', title: 'جولة في المطعم والمسبح', client: 'حملة مدونين — حديقة روزا', workSlug: 'roza-bloggers' },
        { video: '/portfolio/bloggers/b-1949/reel.mp4', poster: '/portfolio/bloggers/b-1949/poster.jpg', title: 'زيارة مسائية', client: 'حملة مدونين — حديقة روزا', workSlug: 'roza-bloggers' },
        { video: '/portfolio/bloggers/b-2058/reel.mp4', poster: '/portfolio/bloggers/b-2058/poster.jpg', title: 'ميني ڤلوق', client: 'حملة مدونين — حديقة روزا', workSlug: 'roza-bloggers' },
        { video: '/portfolio/bloggers/b-2947/reel.mp4', poster: '/portfolio/bloggers/b-2947/poster.jpg', title: 'جولة في البوفيه', client: 'حملة مدونين — حديقة روزا', workSlug: 'roza-bloggers' },
      ] },
    ],
  },
  quality: {
    title: 'الجودة والمعايير',
    stages: [
      'الموجز والأهداف',
      'التخطيط والسيناريو واعتماد العميل',
      'التصوير',
      'المونتاج والتصحيح اللوني',
      'المراجعة الداخلية للجودة',
      'التسليم بالصيغ المطلوبة',
    ],
    checks: [
      'دقة الألوان وجودة الصوت',
      'الاتساق مع هوية العميل',
      'مواصفات كل منصة',
      'ملفات التسليم والنسخ الاحتياطية',
    ],
    equipment: '',
  },
  packages: {
    title: 'باقات التصوير والإنتاج',
    lead: 'باقات شهرية للتصوير والإنتاج. الأسعار بدون ضريبة القيمة المضافة.',
    items: [
      {
        id: 'asas', label: 'الباقة ٠١', name: 'أساس', priceFrom: 3800, priceTo: 4800, priceNote: 'ريال / شهرياً · بدون الضريبة',
        features: ['تخطيط ما قبل الإنتاج: أفكار وقائمة لقطات', 'جلسات تصوير حسب نوع العمل والاحتياج، حتى ٤ ساعات شهرياً', '٤ ريلز', '١٠ صور محتوى ومنتجات', 'مونتاج وتصحيح لوني', 'موسيقى مرخصة', 'جولة تعديل واحدة'],
        cta: 'احجز هذه الباقة',
      },
      {
        id: 'numuw', label: 'الباقة ٠٢', name: 'نمو', priceFrom: 7000, priceTo: 9000, priceNote: 'ريال / شهرياً · بدون الضريبة', featured: true, badge: 'الأكثر طلباً',
        features: ['تخطيط ما قبل الإنتاج: أفكار وتقويم محتوى وسيناريوهات', 'جلسات تصوير حسب نوع العمل والاحتياج، حتى ٨ ساعات شهرياً', '٨ ريلز', '٢٠ صورة محتوى ومنتجات', 'مونتاج وتصحيح لوني', 'موسيقى مرخصة', 'جولتا تعديل'],
        cta: 'احجز هذه الباقة',
      },
      {
        id: 'siyada', label: 'الباقة ٠٣', name: 'سيادة', priceFrom: 16000, priceNote: 'ريال / شهرياً · بدون الضريبة',
        features: ['تخطيط ما قبل الإنتاج الكامل: سيناريو وستوري بورد واستكشاف مواقع وجدول تصوير', 'جلسات تصوير حسب نوع العمل والاحتياج، حتى ١٦ ساعة شهرياً', '١٢ – ١٥ ريلاً', '٤٠ صورة محتوى ومنتجات', 'فيديو إعلاني ٣٠ – ٦٠ ثانية', 'مونتاج وتصحيح لوني', 'موسيقى مرخصة', '٣ جولات تعديل', 'مدير إنتاج مخصص'],
        cta: 'احجز هذه الباقة',
      },
      {
        id: 'custom', label: 'الباقة ٠٤', name: 'باقتك المخصصة', priceText: 'حسب الاستشارة', priceNote: 'عرض مكتوب خلال ٤٨ ساعة', custom: true,
        features: ['جلسات التصوير بحسب احتياجك', 'عدد الريلز والصور', 'فيديو تعريفي أو إعلاني', 'تغطية الفعاليات', 'تُسعَّر بعد استشارة تشخيصية'],
        cta: 'اطلب عرضاً مخصصاً',
      },
    ],
    notes: [
      'الأسعار بدون ضريبة القيمة المضافة (١٥٪) · الحد الأدنى للباقات الشهرية ٣ أشهر',
      'لا تشمل الباقات: السفر، والمواهب والممثلين، وجولات التعديل الإضافية. وأي جلسات تصوير خارج السقف تُسعَّر حسب الحاجة',
      'إضافات حسب الطلب: درون، ومصور أو كاميرا إضافية، وتسليم في اليوم نفسه، وترجمة وتسميات توضيحية',
    ],
  },
  works: {
    title: 'أعمال القسم',
    items: [
      { workSlug: 'samara-clinic', client: 'عيادات سمارة', kind: 'فيديو تعريفي لعيادة تجميل' },
      { workSlug: 'nm-bright', client: 'NM Bright', kind: 'فيديو إعلاني لحملة على ميتا' },
    ],
  },
  faqs: [
    { q: 'كم تستغرق مدة التسليم؟', a: '' },
    { q: 'كم جولة تعديل تشمل الباقة؟', a: 'جولة واحدة في باقة أساس، وجولتان في نمو، وثلاث جولات في سيادة. الجولات الإضافية تُسعَّر حسب الحاجة.' },
    { q: 'هل التصوير داخل الاستوديو أم في موقع العميل؟', a: '' },
    { q: 'هل الأسعار تشمل الضريبة؟', a: 'لا، الأسعار المعروضة بدون ضريبة القيمة المضافة (١٥٪).' },
    { q: 'ما أقل مدة للاشتراك في الباقات الشهرية؟', a: 'ثلاثة أشهر كحد أدنى.' },
    { q: 'ماذا لا تشمل الباقات؟', a: 'السفر، والمواهب والممثلين، وجولات التعديل الإضافية، وأي جلسات تصوير خارج السقف الشهري — وكلها تُسعَّر حسب الحاجة.' },
  ],
  cta: { title: 'جاهز لإنتاج محتوى يليق بعلامتك؟', button: 'احجز استشارة إنتاج مجانية' },
  contact: { whatsapp: '966570591088', email: '' },
  form: {
    title: 'اطلب باقتك المخصصة',
    lead: 'أخبرنا عن احتياجك ونصمم لك باقة تصوير وإنتاج تناسب عملك. يصلك عرض مكتوب خلال ٤٨ ساعة بعد الاستشارة التشخيصية.',
    sectors: ['مطاعم ومقاهي', 'عيادات ومراكز طبية', 'مستشفيات', 'سيارات وخدماتها', 'عقارات ومقاولات', 'تجزئة ومتاجر إلكترونية', 'فعاليات ومناسبات', 'تعليم وتدريب', 'ضيافة وسياحة', 'أخرى'],
    services: ['ريلز ومحتوى للمنصات', 'تصوير منتجات أو مطعم أو مكان', 'فيديو تعريفي أو مقابلة', 'فيديو إعلاني', 'تغطية فعالية أو مناسبة', 'تصوير أشخاص أو فريق عمل', 'تخطيط وسيناريو وستوري بورد (ما قبل الإنتاج)', 'أخرى (اكتبها في التفاصيل)'],
    reels: ['لم أحدد', '١ – ٤', '٥ – ٨', '٩ – ١٥', 'أكثر من ١٥'],
    photos: ['لم أحدد', 'حتى ١٠', '١١ – ٢٠', '٢١ – ٤٠', 'أكثر من ٤٠'],
    locations: ['لم أحدد', 'في موقعنا (المحل / الفرع / المكتب)', 'في استوديو', 'أكثر من موقع', 'خارج الرياض'],
    budgets: ['غير محددة بعد', 'أقل من ٤٬٠٠٠ ريال', '٤٬٠٠٠ – ٨٬٠٠٠ ريال', '٨٬٠٠٠ – ١٦٬٠٠٠ ريال', 'أكثر من ١٦٬٠٠٠ ريال'],
    starts: ['فوراً', 'خلال أسبوعين', 'خلال شهر', 'خلال ٣ أشهر', 'أستكشف الخيارات فقط'],
    contactTimes: ['أي وقت', 'صباحاً (٩ – ١٢)', 'ظهراً (١٢ – ٤)', 'مساءً (٤ – ٩)'],
    after: [
      { title: 'استشارة تشخيصية', text: 'نتواصل معك لنفهم نشاطك واحتياجك.' },
      { title: 'عرض مكتوب خلال ٤٨ ساعة', text: 'باقة مصممة لك: المخرجات والسعر ومدة التسليم.' },
      { title: 'بدء التنفيذ', text: 'بعد موافقتك نبدأ بالتخطيط والتصوير.' },
    ],
    notes: [
      'الأسعار بدون ضريبة القيمة المضافة (١٥٪).',
      'الباقات الشهرية بحد أدنى ٣ أشهر.',
    ],
  },
  seo: {
    title: 'تصوير وإنتاج فيديو في الرياض — باقات شهرية',
    description: 'قسم الإنتاج في هيمنة: فيديو إعلاني، تصوير منتجات، ريلز، موشن جرافيك، بودكاست وتغطية فعاليات في الرياض. باقات شهرية تبدأ من ٣٬٨٠٠ ريال.',
  },
}

/** "3,800 – 4,800" with Arabic digits, or "من 16,000", or the free text. */
export function packagePrice(p: Pick<ProdPackage, 'priceFrom' | 'priceTo' | 'priceText'>): { main: string; prefix?: string } {
  const f = (n: number) => n.toLocaleString('ar-SA')
  if (p.priceFrom && p.priceTo) return { main: `${f(p.priceFrom)} – ${f(p.priceTo)}` }
  if (p.priceFrom) return { main: f(p.priceFrom), prefix: 'من' }
  return { main: p.priceText || 'حسب الاستشارة' }
}
