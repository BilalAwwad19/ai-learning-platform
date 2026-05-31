import { notFound } from 'next/navigation'
import { DashboardPageShell } from '@/components/dashboard-page-shell'
import { LazyCourseCurriculumEditor } from '@/components/admin/lazy/admin-lazy-chunks'
import { CourseForm } from '@/components/admin/course-form'
import { fetchAdminCourseDetail } from '@/lib/admin-data'
import { createClient } from '@/lib/supabase/server'

export default async function AdminCourseDetailPage({
  params,
}: {
  params: Promise<{ courseId: string }>
}) {
  const { courseId } = await params
  const supabase = await createClient()
  const { data: course, error } = await fetchAdminCourseDetail(supabase, courseId)

  if (!course) {
    notFound()
  }

  return (
    <DashboardPageShell
      title={course.title}
      description="Edit course details and manage modules & lessons"
      backHref="/admin/courses"
      backLabel="Courses"
      breadcrumbs={[
        { label: 'Admin', href: '/admin' },
        { label: 'Courses', href: '/admin/courses' },
        { label: course.title },
      ]}
      className="space-y-8"
    >
      {error && (
        <p className="text-sm text-destructive bg-destructive/10 rounded-md px-3 py-2">
          {error}
        </p>
      )}

      <section className="space-y-4">
        <h2 className="text-lg font-semibold">Course details</h2>
        <CourseForm
          mode="edit"
          courseId={course.id}
          initialTitle={course.title}
          initialDescription={course.description}
        />
      </section>

      <LazyCourseCurriculumEditor course={course} />
    </DashboardPageShell>
  )
}
