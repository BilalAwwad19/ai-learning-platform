"use client"

import Link from "next/link"
import { ArrowRight, BookOpen, Play } from "lucide-react"

import { Card, CardContent, CardFooter } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { ProgressBar } from "@/components/progress-bar"
import { ds } from "@/lib/design-system"
import type { CourseWithModules } from "@/lib/types"
import { cn } from "@/lib/utils"
import { courseHref, courseResumeHref } from "@/lib/routes"

interface CourseCardProps {
  course: CourseWithModules
  variant?: "default" | "compact"
  resume?: boolean
}

const LEVEL_STYLES: Record<string, string> = {
  Beginner: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  Intermediate: "bg-primary/10 text-primary",
  Advanced: "bg-amber-500/10 text-amber-800 dark:text-amber-200",
}

const CARD_HOVER =
  "transition-all duration-300 ease-out hover:-translate-y-1 hover:border-primary/30 hover:shadow-lg"

function resolveCategory(course: CourseWithModules): string {
  const instructor = course.instructor?.trim()
  if (instructor && instructor.toLowerCase() !== "pylearn") {
    return instructor
  }
  return "Python"
}

function resolveCta(
  course: CourseWithModules,
  progress: number,
  resume: boolean
): { label: string; href: string | null } {
  const overviewHref = courseHref(course)
  const resumeHref = courseResumeHref(course)
  const isComplete = course.is_course_complete === true
  const hasProgress = progress > 0

  if (isComplete) {
    return { label: "Review Course", href: resumeHref ?? overviewHref }
  }
  if (resume || hasProgress) {
    return { label: "Continue Learning", href: resumeHref ?? overviewHref }
  }
  return { label: "View Course", href: overviewHref }
}

function DifficultyBadge({ level }: { level: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold leading-none",
        LEVEL_STYLES[level] ?? LEVEL_STYLES.Beginner
      )}
    >
      {level}
    </span>
  )
}

function CourseProgress({
  progress,
  completedLessons,
  totalLessons,
}: {
  progress: number
  completedLessons: number
  totalLessons: number
}) {
  const hasStarted = progress > 0

  return (
    <div
      className={cn(
        "space-y-2.5 rounded-lg border p-3",
        hasStarted
          ? "border-primary/15 bg-primary/[0.04]"
          : "border-border/60 bg-muted/30"
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-muted-foreground">Progress</span>
        <span
          className={cn(
            "text-xl font-bold tabular-nums tracking-tight",
            hasStarted ? "text-primary" : "text-muted-foreground"
          )}
        >
          {progress}%
        </span>
      </div>
      <ProgressBar value={progress} size="lg" emphasis={hasStarted} />
      {totalLessons > 0 ? (
        <p className={ds.typography.caption}>
          {completedLessons} of {totalLessons} lessons complete
        </p>
      ) : null}
    </div>
  )
}

function CourseCardCta({ label }: { label: string }) {
  const isContinue = label === "Continue Learning"

  return (
    <span
      className={cn(
        "inline-flex w-full items-center justify-center gap-2 rounded-md px-4 py-2.5 text-sm font-semibold transition-colors",
        isContinue
          ? "bg-primary text-primary-foreground shadow-sm group-hover:bg-primary/90 group-hover:shadow-md"
          : "border border-border bg-background text-foreground group-hover:bg-muted/60"
      )}
    >
      {isContinue ? <Play className="size-4 shrink-0 fill-current" /> : null}
      {label}
      <ArrowRight className="size-4 shrink-0 opacity-80 transition-transform group-hover:translate-x-0.5" />
    </span>
  )
}

export function CourseCard({ course, variant = "default", resume = false }: CourseCardProps) {
  const title = course.title || "Untitled course"
  const level = course.level || "Beginner"
  const category = resolveCategory(course)
  const totalLessons = course.total_lessons ?? 0
  const completedLessons = course.completed_lessons ?? 0
  const progress = course.progress ?? 0
  const { label: ctaLabel, href } = resolveCta(course, progress, resume)

  const cardShell = cn(
    ds.surface.cardInteractive,
    CARD_HOVER,
    "group flex h-full flex-col gap-0 overflow-hidden py-0"
  )

  if (variant === "compact") {
    const content = (
      <Card className={cardShell}>
        <CardContent className={ds.spacing.cardBodyCompact}>
          <div className="flex items-center gap-3">
            <div className={cn(ds.surface.iconBox, "bg-primary/10")}>
              <BookOpen className="size-5 text-primary" />
            </div>
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex items-center gap-2">
                <span className={cn(ds.typography.caption, "uppercase tracking-wide")}>
                  {category}
                </span>
                <DifficultyBadge level={level} />
              </div>
              <h3
                className={cn(
                  ds.typography.subsectionTitle,
                  "truncate transition-colors group-hover:text-primary"
                )}
              >
                {title}
              </h3>
            </div>
            <div className="shrink-0 text-right">
              <p className="text-sm font-bold tabular-nums text-primary">{progress}%</p>
              <ProgressBar value={progress} size="sm" className="mt-1 w-14" emphasis={progress > 0} />
            </div>
          </div>
        </CardContent>
      </Card>
    )

    if (!href) return content

    return (
      <Link href={href} className="block h-full w-full text-left">
        {content}
      </Link>
    )
  }

  const cardBody = (
    <>
      <div className="relative aspect-[16/10] overflow-hidden bg-gradient-to-br from-primary/15 via-primary/5 to-accent/15">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(255,255,255,0.12),transparent_50%)]" />
        <div className="absolute inset-0 flex items-center justify-center">
          <div className={cn(ds.surface.iconBoxLg, "bg-background/60 shadow-sm backdrop-blur-sm")}>
            <BookOpen className="size-7 text-primary/70" />
          </div>
        </div>
      </div>

      <CardContent className={cn(ds.spacing.cardBody, "flex flex-1 flex-col space-y-4 pt-5")}>
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              {category}
            </span>
            <DifficultyBadge level={level} />
          </div>
          <h3
            className={cn(
              ds.typography.cardTitle,
              "line-clamp-2 transition-colors group-hover:text-primary"
            )}
          >
            {title}
          </h3>
        </div>

        <CourseProgress
          progress={progress}
          completedLessons={completedLessons}
          totalLessons={totalLessons}
        />
      </CardContent>
    </>
  )

  const cardFooter = (
    <CardFooter className={cn(ds.spacing.cardBody, "mt-auto pt-0 pb-5")}>
      <CourseCardCta label={ctaLabel} />
    </CardFooter>
  )

  if (!href) {
    return (
      <Card className={cardShell}>
        {cardBody}
        <CardFooter className={cn(ds.spacing.cardBody, "pt-0 pb-5")}>
          <Button className="w-full font-semibold" disabled>
            {ctaLabel}
          </Button>
        </CardFooter>
      </Card>
    )
  }

  return (
    <Link href={href} className="block h-full">
      <Card className={cn(cardShell, "h-full cursor-pointer")}>
        {cardBody}
        {cardFooter}
      </Card>
    </Link>
  )
}
