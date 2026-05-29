import { DashboardPageShell } from '@/components/dashboard-page-shell'
import { CourseForm } from '@/components/admin/course-form'

export default function AdminNewCoursePage() {
  return (
    <DashboardPageShell
      title="New course"
      description="Add a new course to the platform"
      backHref="/admin/courses"
      backLabel="Courses"
      breadcrumbs={[
        { label: 'Admin', href: '/admin' },
        { label: 'Courses', href: '/admin/courses' },
        { label: 'New course' },
      ]}
    >
      <CourseForm mode="create" />
    </DashboardPageShell>
  )
}
