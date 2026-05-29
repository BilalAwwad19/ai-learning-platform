import Link from 'next/link'
import { DashboardPageShell } from '@/components/dashboard-page-shell'
import { FinalProjectsManager } from '@/components/admin/final-projects-manager'
import { fetchAdminCourses } from '@/lib/admin-data'
import { fetchAllSubmissionsAdmin } from '@/lib/final-projects'
import { createClient } from '@/lib/supabase/server'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'

export default async function AdminFinalProjectsPage() {
  const supabase = await createClient()
  const [submissions, coursesResult] = await Promise.all([
    fetchAllSubmissionsAdmin(supabase),
    fetchAdminCourses(supabase),
  ])

  const courses = coursesResult.data

  return (
    <DashboardPageShell
      title="Final Projects"
      description="Review student capstone submissions, assign grades, and provide feedback."
      showBack={false}
    >
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {courses.map((course) => {
          const count = submissions.filter(
            (s) => s.course_id === course.id
          ).length
          return (
            <Card key={course.id}>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">{course.title}</CardTitle>
              </CardHeader>
              <CardContent className="flex items-center justify-between gap-2">
                <p className="text-sm text-muted-foreground">
                  {count} submission{count === 1 ? '' : 's'}
                </p>
                <Button variant="outline" size="sm" asChild>
                  <Link href={`/admin/final-projects/${course.id}`}>
                    View
                  </Link>
                </Button>
              </CardContent>
            </Card>
          )
        })}
      </div>

      <FinalProjectsManager submissions={submissions} />
    </DashboardPageShell>
  )
}
