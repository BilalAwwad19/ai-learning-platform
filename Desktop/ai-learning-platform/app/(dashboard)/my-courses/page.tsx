import Link from "next/link"
import { BookOpen } from "lucide-react"
import { CourseCard } from "@/components/course-card"
import { DashboardPageShell } from "@/components/dashboard-page-shell"
import { EmptyStateCard } from "@/components/empty-state-card"
import { Button } from "@/components/ui/button"
import { ds } from "@/lib/design-system"
import { fetchEnrolledCoursesWithCurriculum } from "@/lib/enrollments"
import { cn } from "@/lib/utils"
import { resolveCourseId } from "@/lib/routes"
import { createClient } from "@/lib/supabase/server"

export default async function MyCoursesPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const courses = await fetchEnrolledCoursesWithCurriculum(supabase, user?.id)

  return (
    <DashboardPageShell
      title="My Courses"
      description="Continue the courses you are enrolled in"
      showBack={false}
    >
      {courses.length === 0 ? (
        <EmptyStateCard
          icon={BookOpen}
          title="No enrolled courses"
          description="Browse the catalog and enroll to start learning."
          action={
            <Button variant="outline" className={ds.buttonSecondary} asChild>
              <Link href="/courses">Browse courses</Link>
            </Button>
          }
        />
      ) : (
        <div className={cn("grid md:grid-cols-2 xl:grid-cols-3", ds.spacing.gridCards)}>
          {courses.map((course) => {
            const courseId = resolveCourseId(course)
            if (!courseId) {
              console.error("[my-courses] course missing id", { course })
              return null
            }

            return (
              <CourseCard
                key={courseId}
                course={{ ...course, id: courseId }}
                resume
              />
            )
          })}
        </div>
      )}
    </DashboardPageShell>
  )
}
