import { notFound } from 'next/navigation'
import { DashboardPageShell } from '@/components/dashboard-page-shell'
import { FinalProjectsManager } from '@/components/admin/final-projects-manager'
import { fetchAdminCourses } from '@/lib/admin-data'
import { fetchCourseSubmissions } from '@/lib/final-projects'
import { createClient } from '@/lib/supabase/server'

export default async function AdminCourseFinalProjectsPage({
  params,
}: {
  params: Promise<{ courseId: string }>
}) {
  const { courseId } = await params
  const supabase = await createClient()

  const [coursesResult, submissions] = await Promise.all([
    fetchAdminCourses(supabase),
    fetchCourseSubmissions(supabase, courseId),
  ])

  const course = coursesResult.data.find((c) => c.id === courseId)
  if (!course) {
    notFound()
  }

  const rows = submissions.map((s) => ({
    ...s,
    course_title: course.title,
  }))

  const pageTitle = `Final Projects — ${course.title}`

  return (
    <DashboardPageShell
      title={pageTitle}
      description="Submissions for this course only."
      backHref="/admin/final-projects"
      backLabel="Final projects"
      breadcrumbs={[
        { label: 'Admin', href: '/admin' },
        { label: 'Final projects', href: '/admin/final-projects' },
        { label: course.title },
      ]}
    >
      <FinalProjectsManager submissions={rows} courseFilter={courseId} />
    </DashboardPageShell>
  )
}
