/**
 * Readiness + Arabic SEO checks for studio documents. Pure functions, used by
 * the editor (live score while typing), the lists and the server (blocking
 * errors stop a publish). Each check says what to do about it in plain Arabic.
 */
import { articleStats } from '@/lib/article'
import type { InsightData, MediaItem, WorkData, PageData, DocKind, DocData } from './shared'
import { SLUG_RE } from './shared'

export type Level = 'ok' | 'warn' | 'error'
export interface Check { key: string; label: string; level: Level; hint?: string; field?: string }
export interface Report { score: number; checks: Check[]; errors: Check[] }

/** Fold Arabic spelling variants so "الإعلانات" matches "الاعلانات". */
export function normAr(s: string): string {
  return s
    .toLowerCase()
    .replace(/[ً-ٰٟـ]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/\s+/g, ' ')
    .trim()
}

const has = (hay: string, needle: string) => !!needle && normAr(hay).includes(normAr(needle))

function report(checks: Check[]): Report {
  const scored = checks.length || 1
  const pts = checks.reduce((n, c) => n + (c.level === 'ok' ? 1 : c.level === 'warn' ? 0.45 : 0), 0)
  return { score: Math.round((pts / scored) * 100), checks, errors: checks.filter(c => c.level === 'error') }
}

const range = (n: number, lo: number, hi: number) => n >= lo && n <= hi

export function checkInsight(d: InsightData, media?: Map<string, MediaItem>): Report {
  const st = articleStats(d.body || '')
  const kw = (d.keywords ?? [])[0]?.trim() ?? ''
  const firstPara = st.paragraphs[0] ?? ''
  const sentences = (d.body || '').split(/[.!؟?\n]+/).map(s => s.trim()).filter(s => s.split(/\s+/).length > 2)
  const avgSentence = sentences.length ? sentences.reduce((n, s) => n + s.split(/\s+/).length, 0) / sentences.length : 0
  const internal = st.links.filter(l => l.href.startsWith('/'))
  const imgsNoAlt = st.images.filter(i => !i.alt.trim() && !media?.get(i.src)?.alt)
  const tl = (d.title || '').trim().length
  const el = (d.excerpt || '').trim().length

  const checks: Check[] = [
    !tl ? { key: 'title', label: 'العنوان فارغ', level: 'error', field: 'title' }
      : range(tl, 25, 65) ? { key: 'title', label: `طول العنوان مناسب (${tl} حرفاً)`, level: 'ok', field: 'title' }
      : { key: 'title', label: tl > 65 ? `العنوان طويل (${tl} حرفاً)` : `العنوان قصير (${tl} حرفاً)`, level: 'warn', hint: 'قوقل يعرض قرابة ٦٠ حرفاً — اجعله بين ٢٥ و٦٥.', field: 'title' },
    !SLUG_RE.test(d.slug || '') ? { key: 'slug', label: 'الرابط غير صالح', level: 'error', hint: 'حروف إنجليزية صغيرة وأرقام وشرطات فقط، مثل saudi-seo-guide', field: 'slug' }
      : { key: 'slug', label: 'الرابط نظيف وقصير', level: d.slug.length <= 60 ? 'ok' : 'warn', field: 'slug' },
    !el ? { key: 'excerpt', label: 'الوصف المختصر فارغ', level: 'error', hint: 'يظهر تحت العنوان في نتائج قوقل وفي بطاقة المقال.', field: 'excerpt' }
      : range(el, 70, 165) ? { key: 'excerpt', label: `طول الوصف مثالي (${el} حرفاً)`, level: 'ok', field: 'excerpt' }
      : { key: 'excerpt', label: el > 165 ? `الوصف طويل (${el} حرفاً) وسيُقطع` : `الوصف قصير (${el} حرفاً)`, level: 'warn', hint: 'الأفضل بين ٧٠ و١٦٠ حرفاً.', field: 'excerpt' },
    st.words < 80 ? { key: 'words', label: `المقال قصير جداً (${st.words} كلمة)`, level: 'error', hint: 'اكتب ٦٠٠ كلمة على الأقل ليُنافس في البحث.', field: 'body' }
      : st.words >= 600 ? { key: 'words', label: `${st.words.toLocaleString('ar-SA')} كلمة — طول ممتاز`, level: 'ok', field: 'body' }
      : { key: 'words', label: `${st.words.toLocaleString('ar-SA')} كلمة`, level: 'warn', hint: 'المقالات التي تتصدر في السوق السعودي غالباً ٨٠٠+ كلمة.', field: 'body' },
    !kw ? { key: 'kw', label: 'لا توجد كلمة مفتاحية رئيسية', level: 'warn', hint: 'أول كلمة في «الكلمات المفتاحية» هي التي نقيس عليها.', field: 'keywords' }
      : has(d.title, kw) ? { key: 'kw-title', label: `«${kw}» في العنوان`, level: 'ok', field: 'title' }
      : { key: 'kw-title', label: `«${kw}» غير موجودة في العنوان`, level: 'warn', hint: 'ضعها في العنوان ولو بصيغة قريبة.', field: 'title' },
    ...(kw ? [
      has(d.excerpt, kw) ? { key: 'kw-ex', label: 'الكلمة المفتاحية في الوصف', level: 'ok' as Level, field: 'excerpt' } : { key: 'kw-ex', label: 'الكلمة المفتاحية ليست في الوصف', level: 'warn' as Level, field: 'excerpt' },
      has(firstPara, kw) ? { key: 'kw-p1', label: 'الكلمة المفتاحية في أول فقرة', level: 'ok' as Level, field: 'body' } : { key: 'kw-p1', label: 'اذكر الكلمة المفتاحية في أول فقرة', level: 'warn' as Level, hint: 'قوقل والقارئ يقرّران من أول سطرين.', field: 'body' },
      st.headings.some(h => has(h, kw)) ? { key: 'kw-h', label: 'الكلمة المفتاحية في عنوان فرعي', level: 'ok' as Level, field: 'body' } : { key: 'kw-h', label: 'لا يوجد عنوان فرعي فيه الكلمة المفتاحية', level: 'warn' as Level, field: 'body' },
    ] : []),
    st.headings.length >= 3 ? { key: 'h2', label: `${st.headings.length} عناوين فرعية تسهّل القراءة`, level: 'ok', field: 'body' }
      : { key: 'h2', label: 'عناوين فرعية قليلة', level: 'warn', hint: 'قسّم المقال بعناوين «## » كل ٢٠٠–٣٠٠ كلمة.', field: 'body' },
    avgSentence && avgSentence > 24 ? { key: 'read', label: `الجمل طويلة (${Math.round(avgSentence)} كلمة في المتوسط)`, level: 'warn', hint: 'جمل أقصر = قراءة أسهل على الجوال.', field: 'body' }
      : { key: 'read', label: 'الجمل بطول مريح للقراءة', level: 'ok', field: 'body' },
    internal.length ? { key: 'links', label: `${internal.length} رابط داخلي لصفحات الموقع`, level: 'ok', field: 'body' }
      : { key: 'links', label: 'لا يوجد رابط داخلي', level: 'warn', hint: 'اربط بخدمة أو دراسة حالة، مثل [خدمة السيو](/services/seo).', field: 'body' },
    imgsNoAlt.length ? { key: 'alt', label: `${imgsNoAlt.length} صورة بلا وصف`, level: 'warn', hint: 'الوصف يساعد قوقل للصور وقارئات الشاشة.', field: 'body' }
      : { key: 'alt', label: st.images.length ? 'كل الصور لها وصف' : 'بدون صور (اختياري)', level: 'ok', field: 'body' },
    (d.faqs ?? []).filter(f => f.q && f.a).length >= 2 ? { key: 'faq', label: 'أسئلة شائعة تظهر في نتائج قوقل', level: 'ok', field: 'faqs' }
      : { key: 'faq', label: 'أضف سؤالين شائعين على الأقل', level: 'warn', hint: 'تظهر كنتائج موسّعة في قوقل وتجيب عن بحث صوتي.', field: 'faqs' },
    range((d.keywords ?? []).length, 3, 10) ? { key: 'kws', label: `${(d.keywords ?? []).length} كلمات مفتاحية`, level: 'ok', field: 'keywords' }
      : { key: 'kws', label: 'من ٣ إلى ١٠ كلمات مفتاحية أفضل', level: 'warn', field: 'keywords' },
    { key: 'topic', label: d.topic ? `الموضوع: ${d.topic}` : 'اختر موضوعاً للمقال', level: d.topic ? 'ok' : 'warn', field: 'topic' },
  ]
  return report(checks)
}

export function checkWork(d: WorkData, media?: Map<string, MediaItem>): Report {
  const gallery = d.media ?? []
  const cover = gallery[0]
  const coverItem = cover ? media?.get(cover) : undefined
  const noAlt = gallery.filter(s => media && !media.get(s)?.alt)
  const ambient = d.ambientReel ? media?.get(d.ambientReel.video) : undefined
  const mutedExtras = (d.moreVideos ?? []).filter(v => !v.withSound && media?.get(v.video)?.people)
  const videos = [d.ambientReel, d.spotlightVideo, ...(d.moreVideos ?? [])].filter(Boolean).length

  const checks: Check[] = [
    d.client?.trim() ? { key: 'client', label: 'اسم العميل', level: 'ok', field: 'client' } : { key: 'client', label: 'اسم العميل فارغ', level: 'error', field: 'client' },
    SLUG_RE.test(d.slug || '') ? { key: 'slug', label: 'الرابط صالح', level: 'ok', field: 'slug' }
      : { key: 'slug', label: 'الرابط غير صالح', level: 'error', hint: 'حروف إنجليزية صغيرة وأرقام وشرطات فقط', field: 'slug' },
    d.tagline?.trim() ? { key: 'tagline', label: 'العبارة الرئيسية', level: 'ok', field: 'tagline' } : { key: 'tagline', label: 'العبارة الرئيسية فارغة', level: 'error', hint: 'سطر واحد يلخّص ما صنعناه، يظهر في البطاقة.', field: 'tagline' },
    (d.challenge?.length ?? 0) >= 100 ? { key: 'challenge', label: 'التحدي مشروح', level: 'ok', field: 'challenge' } : { key: 'challenge', label: 'التحدي مختصر جداً', level: 'warn', hint: 'جملتان على الأقل: ما مشكلة العميل قبلنا؟', field: 'challenge' },
    (d.strategy?.length ?? 0) >= 100 ? { key: 'strategy', label: 'الاستراتيجية مشروحة', level: 'ok', field: 'strategy' } : { key: 'strategy', label: 'الاستراتيجية مختصرة جداً', level: 'warn', hint: 'ماذا فعلنا ولماذا؟', field: 'strategy' },
    gallery.length >= 4 ? { key: 'gallery', label: `${gallery.length} صور في المعرض`, level: 'ok', field: 'media' }
      : { key: 'gallery', label: gallery.length ? `${gallery.length} صور فقط` : 'لا توجد صور', level: 'warn', hint: '٤ صور على الأقل تجعل الدراسة مقنعة.', field: 'media' },
    noAlt.length ? { key: 'alt', label: `${noAlt.length} صورة بلا وصف`, level: 'warn', hint: 'افتح الصورة في المكتبة واكتب وصفها.', field: 'media' }
      : { key: 'alt', label: gallery.length ? 'كل الصور لها وصف' : 'وصف الصور', level: gallery.length ? 'ok' : 'warn', field: 'media' },
    cover && !coverItem?.focal ? { key: 'focal', label: 'لم تُحدد نقطة التركيز للغلاف', level: 'warn', hint: 'تضمن ألا يُقص الوجه أو المنتج في البطاقات.', field: 'media' }
      : { key: 'focal', label: 'الغلاف مضبوط', level: cover ? 'ok' : 'warn', field: 'media' },
    videos ? { key: 'video', label: `${videos} فيديو`, level: 'ok', field: 'video' } : { key: 'video', label: 'بدون فيديو', level: 'warn', hint: 'الفيديو يرفع وقت البقاء في الصفحة.', field: 'video' },
    ambient?.people || mutedExtras.length
      ? { key: 'people', label: 'فيديو يظهر فيه أشخاص مضبوط على تشغيل تلقائي صامت', level: 'error', hint: 'سياستنا: من يظهر وجهه يُعرض بزر تشغيل مع الصوت فقط.', field: 'video' }
      : { key: 'people', label: 'سياسة الظهور في الفيديو محترمة', level: 'ok', field: 'video' },
    (d.disciplines?.length ?? 0) ? { key: 'disc', label: 'التخصصات محددة', level: 'ok', field: 'disciplines' } : { key: 'disc', label: 'اختر تخصصاً واحداً على الأقل', level: 'warn', hint: 'تُستخدم في فلترة صفحة الأعمال.', field: 'disciplines' },
    (d.deliverables?.length ?? 0) >= 3 ? { key: 'deliv', label: 'ما سلّمناه واضح', level: 'ok', field: 'deliverables' } : { key: 'deliv', label: 'أضف ٣ مُخرجات على الأقل', level: 'warn', field: 'deliverables' },
    d.logo ? { key: 'logo', label: 'الشعار يظهر في شريط العملاء', level: 'ok', field: 'logo' } : { key: 'logo', label: 'بدون شعار', level: 'warn', hint: 'الشعار يضيف العميل لشريط «يثقون بنا».', field: 'logo' },
  ]
  return report(checks)
}

/** Production department page: what's missing, and the people-in-footage policy. */
export function checkPage(d: PageData, media?: Map<string, MediaItem>): Report {
  const peopleOnWall = (d.wall ?? []).filter(v => media?.get(v.video)?.people)
  const unanswered = (d.faqs ?? []).filter(f => f.q.trim() && !f.a.trim())
  const priced = (d.packages?.items ?? []).filter(p => !p.custom)
  const badPrice = priced.filter(p => !p.priceFrom && !p.priceText)
  const emptyServices = (d.services?.items ?? []).filter(x => !x.title.trim() || !x.text.trim())
  const noResults = (d.works?.items ?? []).filter(w => !w.result)
  const checks: Check[] = [
    d.hero?.title?.trim() && d.hero?.lead?.trim() ? { key: 'hero', label: 'الواجهة مكتملة', level: 'ok', field: 'hero' }
      : { key: 'hero', label: 'عنوان الواجهة أو جملة الفائدة فارغة', level: 'error', hint: 'أول ما يقرأه الزائر — لا تُنشر الصفحة بدونه.', field: 'hero' },
    peopleOnWall.length
      ? { key: 'people', label: 'فيديو يظهر فيه أشخاص ضمن فيديوهات الواجهة الصامتة', level: 'error', hint: 'سياستنا: من يظهر وجهه يُعرض بزر تشغيل مع الصوت فقط — انقله إلى «من إنتاجنا».', field: 'wall' }
      : { key: 'people', label: 'سياسة الظهور في الفيديو محترمة', level: 'ok', field: 'wall' },
    d.showreel ? { key: 'reel', label: 'الشو ريل مضاف', level: 'ok', field: 'showreel' }
      : { key: 'reel', label: 'لا يوجد شو ريل للقسم', level: 'warn', hint: 'إلى أن يُرفع، تعرض الواجهة لقطات صامتة من أعمالنا.', field: 'showreel' },
    emptyServices.length ? { key: 'services', label: `${emptyServices.length} خدمة بلا عنوان أو وصف`, level: 'warn', field: 'services' }
      : { key: 'services', label: `${d.services?.items.length ?? 0} خدمات موصوفة`, level: 'ok', field: 'services' },
    badPrice.length ? { key: 'price', label: `باقة بلا سعر: ${badPrice.map(p => p.name).join('، ')}`, level: 'error', hint: 'اكتب السعر أو نصاً مثل «حسب الاستشارة».', field: 'packages' }
      : { key: 'price', label: 'كل الباقات مسعّرة', level: 'ok', field: 'packages' },
    (d.reels?.items.length ?? 0) >= 3 ? { key: 'reels', label: `${d.reels.items.length} مقاطع في «من إنتاجنا»`, level: 'ok', field: 'reels' }
      : { key: 'reels', label: 'أضف ٣ مقاطع على الأقل في «من إنتاجنا»', level: 'warn', field: 'reels' },
    (() => {
      const cats = d.portfolio?.categories ?? []
      const n = cats.reduce((m, c) => m + c.items.length, 0)
      const untitled = cats.reduce((m, c) => m + c.items.filter(x => !x.title.trim()).length, 0)
      if (!n) return { key: 'portfolio', label: '«أعمال قسم التصوير» فارغة', level: 'warn', hint: 'أضف أعمالاً مصنّفة — تظهر للزوار مع فلتر حسب المجال.', field: 'portfolio' } as Check
      if (untitled) return { key: 'portfolio', label: `${untitled} عمل في قسم التصوير بلا عنوان`, level: 'warn', field: 'portfolio' } as Check
      return { key: 'portfolio', label: `${n} عملاً في قسم التصوير`, level: 'ok', field: 'portfolio' } as Check
    })(),
    unanswered.length ? { key: 'faq', label: `${unanswered.length} سؤال بلا إجابة — لن يظهر`, level: 'warn', hint: unanswered.map(f => f.q).join(' · '), field: 'faqs' }
      : { key: 'faq', label: 'كل الأسئلة مجابة', level: 'ok', field: 'faqs' },
    noResults.length ? { key: 'results', label: `${noResults.length} عمل بلا نتيجة موثّقة`, level: 'warn', hint: 'اكتب النتيجة فقط إن قدّمها العميل فعلاً — وإلا تبقى البطاقة بدونها.', field: 'works' }
      : { key: 'results', label: 'نتائج الأعمال موثّقة', level: 'ok', field: 'works' },
    d.quality?.equipment?.trim() ? { key: 'gear', label: 'المعدات موضّحة', level: 'ok', field: 'quality' }
      : { key: 'gear', label: 'قائمة المعدات فارغة', level: 'warn', hint: 'الكاميرات والإضاءة والصوت — تطمئن العميل الجاد.', field: 'quality' },
    /^\d{9,15}$/.test(d.contact?.whatsapp ?? '') ? { key: 'wa', label: 'رقم واتساب القسم', level: 'ok', field: 'contact' }
      : { key: 'wa', label: 'رقم واتساب القسم غير صالح', level: 'error', hint: 'بالصيغة الدولية بدون + مثل 9665XXXXXXXX', field: 'contact' },
    range(d.seo?.title?.length ?? 0, 25, 65) ? { key: 'seo-t', label: 'عنوان قوقل مناسب', level: 'ok', field: 'seo' }
      : { key: 'seo-t', label: 'عنوان قوقل بين ٢٥ و٦٥ حرفاً', level: 'warn', field: 'seo' },
    range(d.seo?.description?.length ?? 0, 70, 165) ? { key: 'seo-d', label: 'وصف قوقل مناسب', level: 'ok', field: 'seo' }
      : { key: 'seo-d', label: 'وصف قوقل بين ٧٠ و١٦٥ حرفاً', level: 'warn', field: 'seo' },
  ]
  return report(checks)
}

export function checkDoc(kind: DocKind, d: DocData, media?: Map<string, MediaItem>): Report {
  return kind === 'work' ? checkWork(d as WorkData, media) : kind === 'page' ? checkPage(d as PageData, media) : checkInsight(d as InsightData, media)
}
