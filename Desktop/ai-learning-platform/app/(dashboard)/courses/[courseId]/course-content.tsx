"use client"

import Link from "next/link"
import { useState } from "react"
import {
  Clock,
  BookOpen,
  ChevronDown,
  ChevronRight,
  CheckCircle2,
} from "lucide-react"

import { DashboardPageShell } from "@/components/dashboard-page-shell"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { ProgressBar } from "@/components/progress-bar"
import { getLessonTypeIcon, formatLessonDuration } from "@/lib/lesson-display"
import { CompleteCourseButton } from "@/components/complete-course-button"
import { CourseCompletionChecklist } from "@/components/course-completion-checklist"
import { CourseFinalProjectPanel } from "@/components/final-project/course-final-project-panel"
import { courseHref, courseResumeHref, getResumeLesson, lessonHref } from "@/lib/routes"
import { ds } from "@/lib/design-system"
import { cn } from "@/lib/utils"
import type {
  CourseCompletionStatus,
  FinalProjectBrief,
  CourseWithModules,
  LessonWithProgress,
  ProjectSubmission,
} from "@/lib/types"

interface Props {
  course: CourseWithModules
  isEnrolled: boolean
  enrollAction: () => Promise<void>
  finalProject: FinalProjectBrief | null
  isLoggedIn: boolean
  submission: ProjectSubmission | null
  completion: CourseCompletionStatus
}

export default function CourseContent({
  course,
  isEnrolled,
  enrollAction,
  finalProject,
  isLoggedIn,
  submission,
  completion,
}: Props) {
  const modules = Array.isArray(course.modules) ? course.modules : []
  const title = course.title || "Untitled course"
  const description = course.description || ""
  const duration = course.duration || "Self-paced"
  const level = course.level || "Beginner"
  const progress = course.lesson_progress ?? course.progress ?? 0
  const isCourseComplete = course.is_course_complete === true
  const totalLessons = course.total_lessons ?? 0
  const resumeLesson = getResumeLesson(course)
  const resumeHref = courseResumeHref(course)
  const [expandedModules, setExpandedModules] = useState<string[]>(
    modules.map((m) => m.id)
  )

  const toggleModule = (moduleId: string) => {
    setExpandedModules((prev) =>
      prev.includes(moduleId)
        ? prev.filter((id) => id !== moduleId)
        : [...prev, moduleId]
    )
  }

  return (
    <DashboardPageShell
      title={title}
      backHref="/courses"
      backLabel="Courses"
      breadcrumbs={[
        { label: "Courses", href: "/courses" },
        { label: title },
      ]}
      maxWidth="5xl"
    >
      <div>
        <div className="flex flex-col gap-6 md:flex-row">
          <div className="md:w-1/3">
            <div className={cn("aspect-video", ds.radius.lg, "flex items-center justify-center bg-gradient-to-br from-primary/20 to-accent/20")}>
              <BookOpen className="size-16 text-primary/40" />
            </div>
          </div>

          <div className="flex-1">
            <div className="mb-2 flex items-center gap-2">
              <span
                className={cn(
                  ds.typography.caption,
                  "px-2 py-1 font-medium",
                  ds.radius.full,
                  level === "Beginner" && "bg-green-100 text-green-600",
                  level === "Intermediate" &&
                    "bg-blue-100 text-blue-600",
                  level === "Advanced" && "bg-red-100 text-red-600"
                )}
              >
                {level}
              </span>
            </div>

            <p className={cn(ds.typography.description, "mb-4")}>
              {description}
            </p>

            <div className={cn("mb-4 flex gap-4", ds.typography.description)}>
              <div className="flex items-center gap-1.5">
                <Clock className="w-4 h-4" />
                {duration}
              </div>
              <div className="flex items-center gap-1.5">
                <BookOpen className="w-4 h-4" />
                {totalLessons} lessons
              </div>
            </div>

            <ProgressBar value={progress} showLabel />

            {isEnrolled && resumeLesson && (
              <Button className="mt-4" asChild={!!resumeHref} disabled={!resumeHref}>
                {resumeHref ? (
                  <Link href={resumeHref}>
                    {progress >= 100 ? "Review Last Lesson" : "Continue Learning"}
                  </Link>
                ) : (
                  <span>Lesson unavailable</span>
                )}
              </Button>
            )}
            {isEnrolled && isCourseComplete && (
              <p className="text-sm text-green-700 dark:text-green-400 mt-2 font-medium">
                Course completed
              </p>
            )}
            {isEnrolled && !resumeLesson && (
              <p className="text-sm text-muted-foreground mt-4">
                No lessons available.
              </p>
            )}
            {!isEnrolled && (
              <form action={enrollAction}>
                <Button type="submit" className="mt-4">
                  Enroll
                </Button>
              </form>
            )}
          </div>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Course Content</CardTitle>
        </CardHeader>

        <CardContent className="space-y-2">
          {modules.length === 0 ? (
            <p className="text-sm text-muted-foreground">No lessons available.</p>
          ) : (
            modules.map((module, i) => {
            const lessons = Array.isArray(module.lessons) ? module.lessons : []
            const isOpen = expandedModules.includes(module.id)
            const completed = lessons.filter((l) => l.completed).length
            const percent =
              (completed / (lessons.length || 1)) * 100

              return (
              <div
                key={module.id}
                className={cn(ds.radius.md, "overflow-hidden border")}
              >
                <button
                  onClick={() => toggleModule(module.id)}
                  className="flex w-full cursor-pointer justify-between rounded-none p-4 transition-colors duration-200 hover:bg-muted"
                >
                  <div className="text-left">
                    <h3 className={ds.typography.subsectionTitle}>
                      {i + 1}. {module.title || "Untitled module"}
                    </h3>
                    <p className={ds.typography.caption}>
                      {completed}/{lessons.length} lessons •{" "}
                      {Math.round(percent)}%
                    </p>
                  </div>

                  {isOpen ? (
                    <ChevronDown />
                  ) : (
                    <ChevronRight />
                  )}
                </button>

                {isOpen && (
                  <div className="border-t">
                    {lessons.length === 0 ? (
                      <p className="p-3 pl-8 text-sm text-muted-foreground">
                        No lessons available.
                      </p>
                    ) : (
                    lessons.map((lesson: LessonWithProgress) => {
                      const Icon = getLessonTypeIcon(lesson.type)
                      const href = lessonHref(course.id, lesson.id)
                      const content = (
                        <>
                          <div className="flex items-center gap-2">
                            {lesson.completed ? (
                              <CheckCircle2 className="text-green-500" />
                            ) : (
                              <div className="w-4 h-4 border rounded-full" />
                            )}
                            <span>{lesson.title || "Untitled lesson"}</span>
                          </div>

                          <div className="flex items-center gap-2 text-xs text-gray-500">
                            <Icon className="w-3 h-3" />
                            {formatLessonDuration(lesson.duration)}
                          </div>
                        </>
                      )

                      return href ? (
                        isEnrolled ? (
                          <Link
                            key={lesson.id}
                            href={href}
                            className="flex items-center justify-between p-3 pl-8 cursor-pointer hover:bg-muted transition-colors duration-200"
                          >
                            {content}
                          </Link>
                        ) : (
                          <div
                            key={lesson.id}
                            className="flex items-center justify-between p-3 pl-8 opacity-60"
                          >
                            {content}
                          </div>
                        )
                      ) : (
                        <div
                          key={lesson.id}
                          className="flex items-center justify-between p-3 pl-8 opacity-60"
                        >
                          {content}
                        </div>
                      )
                    }))}
                  </div>
                )}
              </div>
            )
            })
          )}
        </CardContent>
      </Card>

      <CourseFinalProjectPanel
        courseId={course.id}
        project={finalProject}
        isLoggedIn={isLoggedIn}
        isEnrolled={isEnrolled}
        submission={submission}
      />

      {isEnrolled && isLoggedIn && (
        <Card className="mt-8">
          <CardHeader>
            <CardTitle>Finish this course</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <CourseCompletionChecklist status={completion} />
            <CompleteCourseButton
              courseId={course.id}
              completion={completion}
            />
          </CardContent>
        </Card>
      )}
    </DashboardPageShell>
  )
}
