import Link from 'next/link'
import { Plus } from 'lucide-react'
import { DashboardPageShell } from '@/components/dashboard-page-shell'
import { LazyCoursesManager } from '@/components/admin/lazy/admin-lazy-chunks'
import { Button } from '@/components/ui/button'
import { fetchAdminCourses } from '@/lib/admin-data'
import { createClient } from '@/lib/supabase/server'

export default async function AdminCoursesPage() {
  const supabase = await createClient()
  const { data: courses, error } = await fetchAdminCourses(supabase)

  return (
    <DashboardPageShell
      title="Courses"
      description="Create, edit, and delete courses. View modules and lessons per course."
      showBack={false}
      actions={
        <Button asChild>
          <Link href="/admin/courses/new">
            <Plus className="w-4 h-4 mr-2" />
            New course
          </Link>
        </Button>
      }
    >
      {error && (
        <p className="text-sm text-destructive bg-destructive/10 rounded-md px-3 py-2">
          {error}
        </p>
      )}

      <LazyCoursesManager courses={courses} />
    </DashboardPageShell>
  )
}
