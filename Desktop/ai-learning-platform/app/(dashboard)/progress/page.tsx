import Link from "next/link"
import { redirect } from "next/navigation"
import {
  Award,
  BookOpen,
  Calendar,
  Target,
  TrendingUp,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { ProgressBar } from "@/components/progress-bar"
import { fetchProgressDashboard } from "@/lib/progress-dashboard"
import { CourseNavigateButton } from "@/components/course-navigate-button"
import { resolveCourseId } from "@/lib/routes"
import { DashboardPageShell } from "@/components/dashboard-page-shell"
import { createClient } from "@/lib/supabase/server"

export default async function ProgressPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect("/login?redirect=/progress")
  }

  const { courses, stats, weeklyActivity, achievements, totalLessonsCompleted } =
    await fetchProgressDashboard(supabase, user.id)

  const maxWeeklyCount = Math.max(
    ...weeklyActivity.map((day) => day.count),
    1
  )

  const earnedAchievements = achievements.filter((a) => a.earned)

  return (
    <DashboardPageShell
      title="Your Progress"
      description="Track your enrolled courses and lesson completion"
      showBack={false}
      className="space-y-8"
    >
      <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
              <TrendingUp className="w-4 h-4" />
              Current Streak
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold">{stats.current_streak} days</p>
            <p className="text-xs text-muted-foreground mt-1">
              Best: {stats.longest_streak} days
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
              <Target className="w-4 h-4" />
              Courses Completed
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold">
              {stats.completed_courses}/{stats.total_courses}
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              {stats.in_progress_courses} in progress
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
              <Calendar className="w-4 h-4" />
              Total Learning Time
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold">{stats.total_hours_learned}h</p>
            <p className="text-xs text-muted-foreground mt-1">
              {stats.lessons_completed_this_week} lessons this week
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
              <BookOpen className="w-4 h-4" />
              Lessons Completed
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold">{totalLessonsCompleted}</p>
            <p className="text-xs text-muted-foreground mt-1">
              Across enrolled courses
            </p>
          </CardContent>
        </Card>
      </div>

      <section className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold">Enrolled Courses</h2>
            <p className="text-sm text-muted-foreground">
              Your progress in each course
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
                <h3 className="font-semibold">No enrollments yet</h3>
                <p className="text-sm text-muted-foreground mt-1">
                  Enroll in a course to start tracking your progress here.
                </p>
              </div>
              <Button asChild>
                <Link href="/courses">Browse Courses</Link>
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {courses.map((course) => {
              const courseId = resolveCourseId(course)
              if (!courseId) {
                console.error("[progress] course missing id", { course })
                return null
              }

              const progress = course.progress ?? 0
              const hasStarted = progress > 0

              return (
                <Card key={courseId}>
                  <CardContent className="p-5 space-y-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="font-semibold line-clamp-1">
                          {course.title || "Untitled course"}
                        </h3>
                        <p className="text-sm text-muted-foreground mt-1">
                          {course.completed_lessons ?? 0}/
                          {course.total_lessons ?? 0} lessons completed
                        </p>
                      </div>
                      <span className="text-sm font-medium text-primary shrink-0">
                        {progress}%
                      </span>
                    </div>
                    <ProgressBar value={progress} showLabel />
                    {!hasStarted && (
                      <p className="text-xs text-muted-foreground">
                        You have not completed any lessons in this course yet.
                      </p>
                    )}
                    <CourseNavigateButton
                      course={{ ...course, id: courseId }}
                      resume={false}
                      className="w-full"
                    >
                      {course.is_course_complete
                        ? "Review Course"
                        : "Continue Learning"}
                    </CourseNavigateButton>
                  </CardContent>
                </Card>
              )
            })}
          </div>
        )}
      </section>

      <Card>
        <CardHeader>
          <CardTitle>Weekly Activity</CardTitle>
        </CardHeader>
        <CardContent>
          {totalLessonsCompleted === 0 ? (
            <p className="text-sm text-muted-foreground py-8 text-center">
              Complete a lesson to see your activity here.
            </p>
          ) : (
            <div className="flex items-end justify-between gap-2 h-40">
              {weeklyActivity.map(({ day, count }) => (
                <div key={day} className="flex-1 flex flex-col items-center gap-2">
                  <div
                    className="w-full bg-primary/20 rounded-t-sm transition-all hover:bg-primary/40 min-h-[4px]"
                    style={{
                      height: `${Math.max(4, (count / maxWeeklyCount) * 100)}%`,
                    }}
                    title={`${count} lesson${count === 1 ? "" : "s"}`}
                  />
                  <span className="text-xs text-muted-foreground">{day}</span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Achievements</CardTitle>
        </CardHeader>
        <CardContent>
          {earnedAchievements.length === 0 ? (
            <p className="text-sm text-muted-foreground py-4">
              Complete lessons to unlock achievements.
            </p>
          ) : null}
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {achievements.map((achievement) => (
              <div
                key={achievement.id}
                className={`p-4 rounded-lg border ${
                  achievement.earned
                    ? "bg-primary/5 border-primary/20"
                    : "bg-muted/50 border-border opacity-50"
                }`}
              >
                <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center mb-3">
                  <Award
                    className={`w-5 h-5 ${
                      achievement.earned
                        ? "text-primary"
                        : "text-muted-foreground"
                    }`}
                  />
                </div>
                <h4 className="font-medium text-sm">{achievement.title}</h4>
                <p className="text-xs text-muted-foreground">
                  {achievement.description}
                </p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </DashboardPageShell>
  )
}
