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
import { CourseCompletedBadge } from "@/components/course-completed-badge"
import { fetchProgressDashboard } from "@/lib/progress-dashboard"
import { courseHref, resolveCourseId } from "@/lib/routes"
import { CourseNavigateButton } from "@/components/course-navigate-button"
import { EmptyStateCard } from "@/components/empty-state-card"
import { SectionHeader } from "@/components/section-header"
import { DashboardPageShell } from "@/components/dashboard-page-shell"
import { ds } from "@/lib/design-system"
import { cn } from "@/lib/utils"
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
    >
      <div className={cn("grid md:grid-cols-2 lg:grid-cols-4", ds.spacing.grid)}>
        <Card className="gap-4 py-4">
          <CardHeader className="pb-0">
            <CardTitle className={cn(ds.typography.statLabel, "flex items-center gap-2")}>
              <TrendingUp className="size-4" />
              Current Streak
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className={ds.typography.stat}>{stats.current_streak} days</p>
            <p className={cn(ds.typography.caption, "mt-1")}>
              Best: {stats.longest_streak} days
            </p>
          </CardContent>
        </Card>
        <Card className="gap-4 py-4">
          <CardHeader className="pb-0">
            <CardTitle className={cn(ds.typography.statLabel, "flex items-center gap-2")}>
              <Target className="size-4" />
              Courses Completed
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className={ds.typography.stat}>
              {stats.completed_courses}/{stats.total_courses}
            </p>
            <p className={cn(ds.typography.caption, "mt-1")}>
              {stats.in_progress_courses} in progress
            </p>
          </CardContent>
        </Card>
        <Card className="gap-4 py-4">
          <CardHeader className="pb-0">
            <CardTitle className={cn(ds.typography.statLabel, "flex items-center gap-2")}>
              <Calendar className="size-4" />
              Total Learning Time
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className={ds.typography.stat}>{stats.total_hours_learned}h</p>
            <p className={cn(ds.typography.caption, "mt-1")}>
              {stats.lessons_completed_this_week} lessons this week
            </p>
          </CardContent>
        </Card>
        <Card className="gap-4 py-4">
          <CardHeader className="pb-0">
            <CardTitle className={cn(ds.typography.statLabel, "flex items-center gap-2")}>
              <BookOpen className="size-4" />
              Lessons Completed
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className={ds.typography.stat}>{totalLessonsCompleted}</p>
            <p className={cn(ds.typography.caption, "mt-1")}>
              Across enrolled courses
            </p>
          </CardContent>
        </Card>
      </div>

      <section className={ds.spacing.sectionStack}>
        <SectionHeader
          title="Enrolled Courses"
          description="Your progress in each course"
          actions={
            <Button variant="outline" asChild>
              <Link href="/courses">Browse Courses</Link>
            </Button>
          }
        />

        {courses.length === 0 ? (
          <EmptyStateCard
            icon={BookOpen}
            title="No enrollments yet"
            description="Enroll in a course to start tracking your progress here."
            action={
              <Button asChild>
                <Link href="/courses">Browse Courses</Link>
              </Button>
            }
          />
        ) : (
          <div className={cn("grid md:grid-cols-2", ds.spacing.grid)}>
            {courses.map((course) => {
              const courseId = resolveCourseId(course)
              if (!courseId) {
                console.error("[progress] course missing id", { course })
                return null
              }

              const progress = course.progress ?? 0
              const lessonProgress = course.lesson_progress ?? progress
              const isComplete = course.is_course_complete === true
              const hasStarted = progress > 0 || lessonProgress > 0
              const overviewHref = courseHref({ ...course, id: courseId })

              return (
                <Card key={courseId} className="gap-4 py-4">
                  <CardContent className="space-y-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          {overviewHref ? (
                            <Link
                              href={overviewHref}
                              className={cn(
                                ds.typography.subsectionTitle,
                                "line-clamp-1 transition-colors hover:text-primary"
                              )}
                            >
                              {course.title || "Untitled course"}
                            </Link>
                          ) : (
                            <h3 className={cn(ds.typography.subsectionTitle, "line-clamp-1")}>
                              {course.title || "Untitled course"}
                            </h3>
                          )}
                          {isComplete ? <CourseCompletedBadge className="text-[10px]" /> : null}
                        </div>
                        <p className={cn(ds.typography.description)}>
                          {course.completed_lessons ?? 0}/
                          {course.total_lessons ?? 0} lessons ({lessonProgress}%)
                        </p>
                      </div>
                      <span
                        className={cn(
                          "shrink-0 text-sm font-medium tabular-nums",
                          isComplete
                            ? "text-green-600 dark:text-green-400"
                            : "text-primary"
                        )}
                      >
                        {progress}%
                      </span>
                    </div>
                    <ProgressBar value={progress} showLabel />
                    {!hasStarted && (
                      <p className={ds.typography.caption}>
                        You have not completed any lessons in this course yet.
                      </p>
                    )}
                    <CourseNavigateButton
                      course={{ ...course, id: courseId }}
                      resume={!isComplete && hasStarted}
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
                className={cn(
                  ds.spacing.cardBodyCompact,
                  ds.radius.md,
                  "border",
                  achievement.earned
                    ? "border-primary/20 bg-primary/5"
                    : "border-border bg-muted/50 opacity-50"
                )}
              >
                <div className={cn(ds.surface.iconBox, "mb-3 rounded-full bg-primary/10")}>
                  <Award
                    className={cn(
                      "size-5",
                      achievement.earned ? "text-primary" : "text-muted-foreground"
                    )}
                  />
                </div>
                <h4 className={ds.typography.lessonTitle}>{achievement.title}</h4>
                <p className={ds.typography.caption}>{achievement.description}</p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </DashboardPageShell>
  )
}
