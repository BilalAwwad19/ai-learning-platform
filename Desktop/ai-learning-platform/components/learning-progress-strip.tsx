"use client"

import { AnimatePresence, motion } from "framer-motion"
import { BookOpen, GraduationCap, Sparkles } from "lucide-react"

import { GUIDED_STEP_FADE_DURATION_S, guidedStepEase } from "@/lib/guided-step-transition"
import { courseProgressPercent } from "@/lib/learning-progress-metrics"
import { cn } from "@/lib/utils"

function AnimatedBar({ value, className }: { value: number; className?: string }) {
  const pct = Math.min(100, Math.max(0, value))
  return (
    <div
      className={cn("h-1.5 w-full overflow-hidden rounded-full bg-primary/15", className)}
    >
      <motion.div
        className="h-full rounded-full bg-gradient-to-r from-primary to-primary/80"
        initial={false}
        animate={{ width: `${pct}%` }}
        transition={{ type: "spring", stiffness: 160, damping: 26 }}
      />
    </div>
  )
}

export type LearningProgressStripProps = {
  lessonStepsCompleted: number
  lessonStepsTotal: number
  lessonMasteryPercent?: number | null
  courseCompletedLessons?: number
  courseTotalLessons?: number
  encouragement?: string | null
  compact?: boolean
  className?: string
}

export function LearningProgressStrip({
  lessonStepsCompleted,
  lessonStepsTotal,
  lessonMasteryPercent,
  courseCompletedLessons,
  courseTotalLessons,
  encouragement,
  compact = false,
  className,
}: LearningProgressStripProps) {
  const lessonPercent =
    lessonStepsTotal > 0
      ? Math.round((lessonStepsCompleted / lessonStepsTotal) * 100)
      : 0
  const coursePercent =
    courseTotalLessons != null && courseCompletedLessons != null
      ? courseProgressPercent(courseCompletedLessons, courseTotalLessons)
      : null
  const showCourse =
    coursePercent != null &&
    courseTotalLessons != null &&
    courseTotalLessons > 0

  return (
    <div className={cn("space-y-2", className)}>
      <div className={cn("space-y-1.5", compact && "space-y-1")}>
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="flex items-center gap-1.5 font-medium text-foreground/90">
            <BookOpen className="h-3.5 w-3.5 text-primary" aria-hidden />
            Lesson
          </span>
          <span className="tabular-nums text-muted-foreground">
            {lessonStepsCompleted}/{lessonStepsTotal} steps
            {lessonMasteryPercent != null ? (
              <span className="ml-1.5 text-primary">
                · {Math.round(lessonMasteryPercent)}% mastery
              </span>
            ) : null}
          </span>
        </div>
        <AnimatedBar value={lessonPercent} />
      </div>

      {showCourse ? (
        <div className={cn("space-y-1.5", compact && "space-y-1")}>
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="flex items-center gap-1.5 font-medium text-muted-foreground">
              <GraduationCap className="h-3.5 w-3.5" aria-hidden />
              Course
            </span>
            <span className="tabular-nums text-muted-foreground">
              {courseCompletedLessons}/{courseTotalLessons} lessons · {coursePercent}%
            </span>
          </div>
          <AnimatedBar value={coursePercent ?? 0} className="opacity-80" />
        </div>
      ) : null}

      <AnimatePresence mode="wait">
        {encouragement ? (
          <motion.p
            key={encouragement}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: GUIDED_STEP_FADE_DURATION_S, ease: guidedStepEase }}
            className={cn(
              "flex items-center gap-1.5 text-xs font-medium text-primary",
              compact && "justify-center"
            )}
          >
            <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden />
            {encouragement}
          </motion.p>
        ) : null}
      </AnimatePresence>
    </div>
  )
}
