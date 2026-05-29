"use client"

import Link from "next/link"
import { Clock, BookOpen, ArrowRight } from "lucide-react"
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card"
import { ProgressBar } from "@/components/progress-bar"
import { CourseNavigateButton } from "@/components/course-navigate-button"
import type { CourseWithModules } from "@/lib/types"
import { cn } from "@/lib/utils"
import { courseHref, courseResumeHref } from "@/lib/routes"

interface CourseCardProps {
  course: CourseWithModules
  variant?: "default" | "compact"
  resume?: boolean
}

export function CourseCard({ course, variant = "default", resume = false }: CourseCardProps) {
  const title = course.title || "Untitled course"
  const description = course.description || ""
  const duration = course.duration || "Self-paced"
  const level = course.level || "Beginner"
  const totalLessons = course.total_lessons ?? 0
  const completedLessons = course.completed_lessons ?? 0
  const progress = course.progress ?? 0
  const overviewHref = courseHref(course)
  const actionHref = resume ? courseResumeHref(course) : overviewHref
  const levelColors = {
    Beginner: "bg-accent/10 text-accent",
    Intermediate: "bg-primary/10 text-primary",
    Advanced: "bg-chart-3/10 text-chart-3",
  }

  if (variant === "compact") {
    const content = (
      <Card className="group hover:border-primary/50 transition-all duration-200">
        <CardContent className="p-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
              <BookOpen className="w-6 h-6 text-primary" />
            </div>
            <div className="flex-1 min-w-0">
              <h3 className="font-medium text-sm truncate group-hover:text-primary transition-colors">
                {title}
              </h3>
              <p className="text-xs text-muted-foreground">
                {completedLessons}/{totalLessons} lessons
              </p>
            </div>
            <div className="shrink-0">
              <ProgressBar value={progress} size="sm" className="w-16" />
            </div>
          </div>
        </CardContent>
      </Card>
    )

    if (!overviewHref) return content

    return (
      <Link href={overviewHref} className="block w-full text-left">
        {content}
      </Link>
    )
  }

  const cardBody = (
    <>
      <CardHeader className="p-0">
        <div className="aspect-video bg-gradient-to-br from-primary/20 to-accent/20 relative overflow-hidden">
          <div className="absolute inset-0 flex items-center justify-center">
            <BookOpen className="w-16 h-16 text-primary/40" />
          </div>
          <div className="absolute top-3 right-3">
            <span
              className={cn(
                "text-xs font-medium px-2 py-1 rounded-full",
                levelColors[level] ?? levelColors.Beginner
              )}
            >
              {level}
            </span>
          </div>
        </div>
      </CardHeader>
      <CardContent className="p-5">
        <h3 className="font-semibold text-lg mb-2 group-hover:text-primary transition-colors line-clamp-1">
          {title}
        </h3>
        <p className="text-sm text-muted-foreground mb-4 line-clamp-2">{description}</p>
        <div className="flex items-center gap-4 text-xs text-muted-foreground mb-4">
          <div className="flex items-center gap-1">
            <Clock className="w-3.5 h-3.5" />
            <span>{duration}</span>
          </div>
          <div className="flex items-center gap-1">
            <BookOpen className="w-3.5 h-3.5" />
            <span>{totalLessons} lessons</span>
          </div>
        </div>
        <ProgressBar value={progress} showLabel />
      </CardContent>
    </>
  )

  if (!overviewHref) {
    return (
      <Card className="group overflow-hidden">
        {cardBody}
        <CardFooter className="p-5 pt-0">
          <CourseNavigateButton course={course} resume={resume} className="w-full">
            {resume
              ? course.is_course_complete
                ? "Review Course"
                : "Continue"
              : "View Course"}
          </CourseNavigateButton>
        </CardFooter>
      </Card>
    )
  }

  if (actionHref === overviewHref) {
    return (
      <Link href={overviewHref} className="block">
        <Card className="group hover:border-primary/50 hover:shadow-lg transition-all duration-300 overflow-hidden cursor-pointer h-full">
          {cardBody}
          <CardFooter className="p-5 pt-0">
            <span className="inline-flex w-full items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground group-hover:bg-primary/90">
              {resume
                ? course.is_course_complete
                  ? "Review Course"
                  : "Continue"
                : "View Course"}
              <ArrowRight className="w-4 h-4 ml-2" />
            </span>
          </CardFooter>
        </Card>
      </Link>
    )
  }

  return (
    <Card className="group hover:border-primary/50 hover:shadow-lg transition-all duration-300 overflow-hidden">
      <Link href={overviewHref} className="block">
        {cardBody}
      </Link>
      <CardFooter className="p-5 pt-0">
        <CourseNavigateButton course={course} resume={resume} className="w-full">
          {resume
            ? course.is_course_complete
              ? "Review Course"
              : "Continue"
            : "View Course"}
        </CourseNavigateButton>
      </CardFooter>
    </Card>
  )
}
