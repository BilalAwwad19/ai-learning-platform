import Link from "next/link"
import { BookOpen, CheckCircle2, Clock } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { CourseCard } from "@/components/course-card"
import { fetchEnrolledCoursesWithCurriculum } from "@/lib/enrollments"
import { resolveCourseId } from "@/lib/routes"
import { DashboardPageShell } from "@/components/dashboard-page-shell"
import { createClient } from "@/lib/supabase/server"

export default async function DashboardPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const courses = await fetchEnrolledCoursesWithCurriculum(supabase, user?.id)
  const userName = user?.user_metadata?.full_name || user?.email || "there"
  const inProgressCount = courses.filter(
    (course) => course.progress > 0 && course.progress < 100
  ).length
  const completedCount = courses.filter(
    (course) => course.is_course_complete === true
  ).length

  return (
    <DashboardPageShell
      title={`Welcome back, ${userName}`}
      description="Pick up where you left off in your enrolled courses."
      showBack={false}
      className="space-y-8"
    >
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardContent className="p-5 flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
              <BookOpen className="w-5 h-5 text-primary" />
            </div>
            <div>
              <p className="text-2xl font-bold">{courses.length}</p>
              <p className="text-sm text-muted-foreground">Enrolled courses</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5 flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-accent/10 flex items-center justify-center">
              <Clock className="w-5 h-5 text-accent" />
            </div>
            <div>
              <p className="text-2xl font-bold">{inProgressCount}</p>
              <p className="text-sm text-muted-foreground">In progress</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5 flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-green-100 flex items-center justify-center">
              <CheckCircle2 className="w-5 h-5 text-green-700" />
            </div>
            <div>
              <p className="text-2xl font-bold">{completedCount}</p>
              <p className="text-sm text-muted-foreground">Completed</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <section className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold">My Courses</h2>
            <p className="text-sm text-muted-foreground">
              Your personal learning queue
            </p>
          </div>
          <Button variant="outline" asChild>
            <Link href="/courses">Browse Courses</Link>
          </Button>
        </div>

        {courses.length === 0 ? (
          <Card>
            <CardContent className="p-8 flex flex-col items-start gap-4">
              <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center">
                <BookOpen className="w-6 h-6 text-primary" />
              </div>
              <div>
                <h3 className="font-semibold">You are not enrolled in any courses yet</h3>
                <p className="text-sm text-muted-foreground mt-1">
                  Browse the catalog and enroll in a course to start learning.
                </p>
              </div>
              <Button asChild>
                <Link href="/courses">Browse Courses</Link>
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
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
                  resume={false}
                />
              )
            })}
          </div>
        )}
      </section>
    </DashboardPageShell>
  )
}
