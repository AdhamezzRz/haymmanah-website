'use client'

import Link from 'next/link'
import { useMemo } from 'react'
import { Icon } from '../Icon'
import { LessonPlayer, LessonThumb, useLearnDone } from './Player'
import { LESSONS, AUDIENCE_LABEL, canSee, type Lesson } from '@/portal/learn/lessons'
import { buildTrack, fmtClock } from '@/portal/learn/timeline'

function useVisible(role: string) {
  return useMemo(() => LESSONS.filter(l => canSee(l.audience, role)), [role])
}

function Duration({ lesson }: { lesson: Lesson }) {
  const t = useMemo(() => buildTrack(lesson), [lesson])
  return <span className="lr-dur"><Icon name="play" size={10} /> {fmtClock(t.total)}</span>
}

function LessonCard({ lesson, done, n }: { lesson: Lesson; done: boolean; n: number }) {
  return (
    <Link href={`/portal/learn/${lesson.id}`} className="pt-card lr-lcard">
      <div className="lr-lcard-media">
        <LessonThumb lesson={lesson} />
        <span className="lr-lcard-play"><Icon name="play" size={22} /></span>
        <Duration lesson={lesson} />
        {done && <span className="lr-done-badge"><Icon name="check" size={13} /> شاهدته</span>}
      </div>
      <div className="lr-lcard-body">
        <div className="lr-lcard-meta"><span>الدرس {n.toLocaleString('ar-EG')}</span><span>·</span><span>{AUDIENCE_LABEL[lesson.audience]}</span></div>
        <h3>{lesson.title}</h3>
        <p>{lesson.summary}</p>
      </div>
    </Link>
  )
}

export function LearnHub({ role }: { role: string }) {
  const lessons = useVisible(role)
  const { done } = useLearnDone()
  const doneCount = lessons.filter(l => done.includes(l.id)).length
  const nextUp = lessons.find(l => !done.includes(l.id)) ?? lessons[0]!
  const pct = lessons.length ? doneCount / lessons.length : 0
  const R = 26, C = 2 * Math.PI * R

  return (
    <div className="lr-hub">
      <div className="pt-page-head">
        <div>
          <div className="pt-eyebrow">تعلّم النظام بالفيديو</div>
          <h1 className="pt-h1">مركز التعلّم</h1>
          <p className="pt-lead">دروس قصيرة متحركة، بصوت وترجمة باللهجة السعودية. كل درس أقل من دقيقتين، ويوريك الخطوات على شاشات النظام نفسها.</p>
        </div>
        <div className="lr-ring" aria-label={`أنهيت ${doneCount} من ${lessons.length} دروس`}>
          <svg viewBox="0 0 64 64" width="64" height="64"><circle cx="32" cy="32" r={R} className="lr-ring-bg" /><circle cx="32" cy="32" r={R} className="lr-ring-fg" strokeDasharray={C} strokeDashoffset={C * (1 - pct)} /></svg>
          <div><b>{doneCount.toLocaleString('ar-EG')} / {lessons.length.toLocaleString('ar-EG')}</b><small>{doneCount === lessons.length ? 'خلّصت كل الدروس 🎉' : 'دروس شاهدتها'}</small></div>
        </div>
      </div>

      <Link href={`/portal/learn/${nextUp.id}`} className="pt-card lr-feature">
        <div className="lr-feature-media">
          <LessonThumb lesson={nextUp} />
          <span className="lr-lcard-play lr-lcard-play-lg"><Icon name="play" size={30} /></span>
        </div>
        <div className="lr-feature-body">
          <div className="pt-eyebrow">{doneCount === 0 ? 'ابدأ من هنا' : doneCount === lessons.length ? 'أعد المشاهدة' : 'كمّل من حيث وقفت'}</div>
          <h2>{nextUp.title}</h2>
          <p>{nextUp.summary}</p>
          <span className="pt-btn pt-btn-primary"><Icon name="play" size={15} /> شغّل الدرس · <Duration lesson={nextUp} /></span>
        </div>
      </Link>

      <h2 className="pt-card-title" style={{ margin: '2rem 0 0.9rem' }}><Icon name="learn" size={17} /> كل الدروس</h2>
      <div className="lr-grid">
        {lessons.map((l, i) => <LessonCard key={l.id} lesson={l} n={i + 1} done={done.includes(l.id)} />)}
      </div>

      <div className="pt-card pt-card-pad lr-tips">
        <Icon name="guide" size={18} />
        <p><b>تلميحات:</b> المسافة للتشغيل والإيقاف · الأسهم للتنقّل بين المقاطع · <kbd>C</kbd> للترجمة · <kbd>M</kbd> للصوت · <kbd>F</kbd> لملء الشاشة. وتلقى زر «درس قصير» في كل قسم له درس. تبي القراءة بدل الفيديو؟ <Link href="/portal/guide">دليل الاستخدام المكتوب ←</Link></p>
      </div>
    </div>
  )
}

export function LessonPage({ id, role }: { id: string; role: string }) {
  const lessons = useVisible(role)
  const idx = lessons.findIndex(l => l.id === id)
  const lesson = lessons[idx]!
  const next = lessons[idx + 1] ?? null
  const { done } = useLearnDone()
  return (
    <div className="lr-lesson">
      <div className="pt-page-head">
        <div>
          <Link href="/portal/learn" className="pt-eyebrow lr-back"><Icon name="chevronRight" size={14} /> مركز التعلّم · الدرس {(idx + 1).toLocaleString('ar-EG')} من {lessons.length.toLocaleString('ar-EG')}</Link>
          <h1 className="pt-h1">{lesson.title}</h1>
          <p className="pt-lead">{lesson.summary}</p>
        </div>
        <Link href={lesson.href} className="pt-btn">جرّبها في النظام <Icon name="arrowLeft" size={15} /></Link>
      </div>

      <LessonPlayer key={lesson.id} lesson={lesson} next={next} />

      <h2 className="pt-card-title" style={{ margin: '2rem 0 0.9rem' }}>دروس أخرى</h2>
      <div className="lr-grid lr-grid-sm">
        {lessons.filter(l => l.id !== id).map(l => <LessonCard key={l.id} lesson={l} n={lessons.indexOf(l) + 1} done={done.includes(l.id)} />)}
      </div>
    </div>
  )
}
