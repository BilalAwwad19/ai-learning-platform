import { CourseCard } from "@/components/course-card"
import { DashboardPageShell } from "@/components/dashboard-page-shell"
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
        <p className="text-muted-foreground">
          You are not enrolled in any courses yet.
        </p>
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
