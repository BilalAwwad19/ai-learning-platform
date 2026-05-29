"use client"

import Link from "next/link"
import { CheckCircle2, Circle, Code, FileText, Play } from "lucide-react"
import { normalizeLessonType, formatLessonDuration } from "@/lib/lesson-display"
import { cn } from "@/lib/utils"
import type { LessonWithProgress } from "@/lib/types"
import { lessonHref } from "@/lib/routes"

interface LessonItemProps {
  lesson: LessonWithProgress
  courseId: string
  isActive?: boolean
}

function LessonTypeGlyph({
  type,
  className,
}: {
  type: unknown
  className?: string
}) {
  const normalized = normalizeLessonType(type)
  if (normalized === "video") {
    return <Play className={className} />
  }
  if (normalized === "exercise") {
    return <Code className={className} />
  }
  return <FileText className={className} />
}

export function LessonItem({ lesson, courseId, isActive }: LessonItemProps) {
  const title = lesson.title || "Untitled lesson"
  const completed = lesson.completed ?? false
  const href = lessonHref(courseId, lesson.id)
  const className = cn(
    "flex items-center gap-3 p-3 rounded-lg transition-all duration-200",
    "hover:bg-secondary/80",
    isActive && "bg-primary/10 border border-primary/20",
    completed && !isActive && "opacity-70"
  )
  const content = (
    <>
      <div className="shrink-0">
        {completed ? (
          <CheckCircle2 className="w-5 h-5 text-accent" />
        ) : (
          <Circle className={cn("w-5 h-5", isActive ? "text-primary" : "text-muted-foreground")} />
        )}
      </div>
      <div className="flex-1 min-w-0">
        <p className={cn(
          "text-sm font-medium truncate",
          isActive && "text-primary",
          completed && !isActive && "text-muted-foreground"
        )}>
          {title}
        </p>
        <div className="flex items-center gap-2 mt-0.5">
          <LessonTypeGlyph type={lesson.type} className="w-3 h-3 text-muted-foreground" />
          <span className="text-xs text-muted-foreground">
            {formatLessonDuration(lesson.duration)}
          </span>
        </div>
      </div>
    </>
  )

  if (!href) {
    return <div className={cn(className, "pointer-events-none opacity-60")}>{content}</div>
  }

  return (
    <Link
      href={href}
      className={className}
    >
      {content}
    </Link>
  )
}
