import Link from "next/link"
import { BookOpen, CheckCircle2, Clock } from "lucide-react"

import { Button } from "@/components/ui/button"
import { CourseCard } from "@/components/course-card"
import { DashboardStatCard } from "@/components/dashboard-stat-card"
import { EmptyStateCard } from "@/components/empty-state-card"
import { SectionHeader } from "@/components/section-header"
import { DashboardPageShell } from "@/components/dashboard-page-shell"
import { ds } from "@/lib/design-system"
import {
  countCompletedCourses,
  countEnrolledCourses,
  countInProgressCourses,
} from "@/lib/enrollment-display-stats"
import { fetchEnrolledCoursesWithCurriculum } from "@/lib/enrollments"
import { resolveCourseId } from "@/lib/routes"
import { cn } from "@/lib/utils"
import { createClient } from "@/lib/supabase/server"

export default async function DashboardPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const courses = await fetchEnrolledCoursesWithCurriculum(supabase, user?.id)
  const userName = user?.user_metadata?.full_name || user?.email || "there"
  const inProgressCount = countInProgressCourses(courses)
  const completedCount = countCompletedCourses(courses)

  return (
    <DashboardPageShell
      title={`Welcome back, ${userName}`}
      description="Pick up where you left off in your enrolled courses."
      showBack={false}
    >
      <div className={cn("grid md:grid-cols-3", ds.spacing.grid)}>
        <DashboardStatCard
          icon={BookOpen}
          value={countEnrolledCourses(courses)}
          label="Enrolled courses"
        />
        <DashboardStatCard
          icon={Clock}
          value={inProgressCount}
          label="In progress"
          iconContainerClassName="bg-accent/10"
          iconClassName="text-accent"
        />
        <DashboardStatCard
          icon={CheckCircle2}
          value={completedCount}
          label="Completed"
          iconContainerClassName="bg-green-100 dark:bg-green-950/40"
          iconClassName="text-green-700 dark:text-green-400"
        />
      </div>

      <section className={ds.spacing.sectionStack}>
        <SectionHeader
          title="My Courses"
          description="Your personal learning queue"
          actions={
            <Button variant="outline" asChild>
              <Link href="/courses">Browse Courses</Link>
            </Button>
          }
        />

        {courses.length === 0 ? (
          <EmptyStateCard
            icon={BookOpen}
            title="You are not enrolled in any courses yet"
            description="Browse the catalog and enroll in a course to start learning."
            action={
              <Button asChild>
                <Link href="/courses">Browse Courses</Link>
              </Button>
            }
          />
        ) : (
          <div className={cn("grid md:grid-cols-2 xl:grid-cols-3", ds.spacing.gridCards)}>
            {courses.map((course) => {
              const courseId = resolveCourseId(course)
              if (!courseId) {
                console.error("[dashboard] course missing id", { course })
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
      </section>
    </DashboardPageShell>
  )
}
