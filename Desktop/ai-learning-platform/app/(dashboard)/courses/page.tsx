import { createClient } from "@/lib/supabase/server"
import { fetchCoursesWithCurriculum } from "@/lib/courses"
import { resolveCourseId } from "@/lib/routes"
import Link from "next/link"
import { BookOpen } from "lucide-react"
import { CourseCard } from "@/components/course-card"
import { DashboardPageShell } from "@/components/dashboard-page-shell"
import { EmptyStateCard } from "@/components/empty-state-card"
import { Button } from "@/components/ui/button"
import { ds } from "@/lib/design-system"
import { cn } from "@/lib/utils"

export default async function CoursesPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const courses = await fetchCoursesWithCurriculum(supabase, {
    userId: user?.id,
  })

  return (
    <DashboardPageShell
      title="Courses"
      description="Browse all available Python courses"
      showBack={false}
    >
      {courses.length === 0 ? (
        <EmptyStateCard
          icon={BookOpen}
          title="No courses available"
          description="Check back soon when new courses are published."
          action={
            <Button variant="outline" asChild>
              <Link href="/dashboard">Back to dashboard</Link>
            </Button>
          }
        />
      ) : (
        <div className={cn("grid md:grid-cols-2 xl:grid-cols-3", ds.spacing.gridCards)}>
          {courses.map((course) => {
            const courseId = resolveCourseId(course)
            if (!courseId) {
              console.error("[courses] course missing id", { course })
              return null
            }

            return (
              <CourseCard
                key={courseId}
                course={{ ...course, id: courseId }}
                resume={false}
              />
            )
          })}
        </div>
      )}
    </DashboardPageShell>
  )
}
