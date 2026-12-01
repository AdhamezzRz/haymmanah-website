import { notFound, redirect } from 'next/navigation'
import { getCurrentUser } from '@/portal/auth'
import { LESSONS, canSee } from '@/portal/learn/lessons'
import { LessonPage } from '@/components/portal/learn/LearnHub'

export const dynamic = 'force-dynamic'

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const lesson = LESSONS.find(l => l.id === id)
  return { title: lesson ? `${lesson.title} · مركز التعلّم` : 'مركز التعلّم' }
}

export default async function LearnLessonPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser()
  if (!user) redirect('/portal/login')
  const { id } = await params
  const lesson = LESSONS.find(l => l.id === id)
  if (!lesson || !canSee(lesson.audience, user.role)) notFound()
  return <LessonPage id={id} role={user.role} />
}
