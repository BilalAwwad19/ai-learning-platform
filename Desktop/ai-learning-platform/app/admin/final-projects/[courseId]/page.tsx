import { notFound } from 'next/navigation'
import { DashboardPageShell } from '@/components/dashboard-page-shell'
import { LazyFinalProjectsAdminView } from '@/components/admin/lazy/admin-lazy-chunks'
import { fetchAdminCourseTitle } from '@/lib/admin-data'
import { fetchCourseSubmissions } from '@/lib/final-projects'
import { createClient } from '@/lib/supabase/server'

export default async function AdminCourseFinalProjectsPage({
  params,
}: {
  params: Promise<{ courseId: string }>
}) {
  const { courseId } = await params
  const supabase = await createClient()

  const [courseResult, submissions] = await Promise.all([
    fetchAdminCourseTitle(supabase, courseId),
    fetchCourseSubmissions(supabase, courseId),
  ])

  const course = courseResult.data
  if (!course) {
    notFound()
  }

  const rows = submissions.map((s) => ({
    ...s,
    course_title: course.title,
  }))

  return (
    <DashboardPageShell
      title={`Final Projects — ${course.title}`}
      description="Submissions for this course. Click a row to review and grade."
      backHref="/admin/final-projects"
      backLabel="All final projects"
      breadcrumbs={[
        { label: 'Admin', href: '/admin' },
        { label: 'Final projects', href: '/admin/final-projects' },
        { label: course.title },
      ]}
    >
      <LazyFinalProjectsAdminView submissions={rows} courseFilter={courseId} />
    </DashboardPageShell>
  )
}
