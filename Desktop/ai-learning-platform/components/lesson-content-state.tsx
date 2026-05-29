"use client"

import Link from "next/link"
import { AlertCircle, BookOpen } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

/** Shared empty-state layout for lesson and guided practice tabs. */
const emptyStateRootClass =
  "flex min-h-0 flex-1 w-full flex-col items-center justify-center gap-4 px-6 py-16 text-center"
const emptyStateIconClass = "h-10 w-10 shrink-0 text-muted-foreground/60"
const emptyStateTitleClass = "text-lg font-semibold tracking-tight text-foreground"
const emptyStateDescriptionClass = "text-sm text-muted-foreground"

export function LessonEmptyState({
  message,
  description,
  backHref,
  backLabel = "Back to course",
  className,
}: {
  message: string
  description?: string
  backHref?: string
  backLabel?: string
  className?: string
}) {
  return (
    <div className={cn(emptyStateRootClass, className)}>
      <BookOpen className={emptyStateIconClass} aria-hidden />
      <div className="max-w-md space-y-1">
        <h2 className={emptyStateTitleClass}>{message}</h2>
        {description ? (
          <p className={emptyStateDescriptionClass}>{description}</p>
        ) : null}
      </div>
      {backHref ? (
        <Button asChild variant="outline" size="sm">
          <Link href={backHref}>{backLabel}</Link>
        </Button>
      ) : null}
    </div>
  )
}

/** @deprecated Prefer `LessonEmptyState` — kept for existing imports. */
export function LessonContentEmpty({
  backHref,
  backLabel = "Back to course",
  title = "No lesson content",
  message,
}: {
  backHref?: string
  backLabel?: string
  title?: string
  message?: string
}) {
  return (
    <LessonEmptyState
      message={title}
      description={message}
      backHref={backHref}
      backLabel={backLabel}
    />
  )
}

export function LessonContentError({
  title = "Could not load lesson",
  message,
  backHref,
  backLabel = "Back to course",
}: {
  title?: string
  message: string
  backHref?: string
  backLabel?: string
}) {
  return (
    <div className={emptyStateRootClass}>
      <AlertCircle
        className="h-10 w-10 shrink-0 text-destructive/80"
        aria-hidden
      />
      <div className="max-w-md space-y-1">
        <h2 className={emptyStateTitleClass}>{title}</h2>
        <p className={emptyStateDescriptionClass}>{message}</p>
      </div>
      {backHref ? (
        <Button asChild variant="outline" size="sm">
          <Link href={backHref}>{backLabel}</Link>
        </Button>
      ) : null}
    </div>
  )
}
