import { redirect } from 'next/navigation'
import { courseHref } from '@/lib/routes'

/** Dedicated route redirects to the inline Final Project section on the course page. */
export default async function FinalProjectPage({
  params,
}: {
  params: Promise<{ courseId: string }>
}) {
  const { courseId } = await params
  const href = courseHref(courseId)
  redirect(href ? `${href}#final-project` : '/courses')
}
