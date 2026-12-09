import type { Metadata } from 'next'
import { getSiteWork, isPreview } from '@/lib/site-content'
import { WorkIndex } from '@/components/work/WorkIndex'
import { DraftBridge } from '@/components/site/DraftBridge'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'أعمالنا',
  description: 'دراسات حالة حقيقية من عملاء هيمنة في الرياض والمملكة — هوية بصرية، تصوير، مونتاج، إعلانات وبرمجة.',
}

export default async function WorkPage() {
  const [work, preview] = await Promise.all([getSiteWork(), isPreview()])
  return (
    <>
      <WorkIndex work={work} />
      {preview && <DraftBridge />}
    </>
  )
}
