"use client"

/** UI LAYER — displays server-derived progress fields only. */

import { AnimatePresence, motion } from "framer-motion"
import { BookOpen, GraduationCap, Sparkles } from "lucide-react"

import { PremiumProgressBar } from "@/components/premium-progress-bar"
import {
  getPremiumFadeUpVariants,
  premiumMotionClassName,
} from "@/lib/guided-step-transition"
import { ds } from "@/lib/design-system"
import { courseProgressPercent } from "@/lib/learning-progress-metrics"
import { cn } from "@/lib/utils"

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
    <div className={cn(ds.learning.progressStack, className)}>
      <div className={cn(ds.learning.progressStack, compact && "space-y-1")}>
        <div className={ds.learning.progressLabelRow}>
          <span className="flex items-center gap-1.5 font-medium text-foreground/90">
            <BookOpen className="h-3.5 w-3.5 text-primary" aria-hidden />
            Lesson
          </span>
          <span className={cn(ds.typography.caption, "tabular-nums")}>
            {lessonStepsCompleted}/{lessonStepsTotal} steps
            {lessonMasteryPercent != null ? (
              <span className="ml-1.5 text-primary">
                · {Math.round(lessonMasteryPercent)}% mastery
              </span>
            ) : null}
          </span>
        </div>
        <PremiumProgressBar value={lessonPercent} />
      </div>

      {showCourse ? (
        <div className={cn(ds.learning.progressStack, compact && "space-y-1")}>
          <div className={ds.learning.progressLabelRow}>
            <span className="flex items-center gap-1.5 font-medium text-muted-foreground">
              <GraduationCap className="h-3.5 w-3.5" aria-hidden />
              Course
            </span>
            <span className={cn(ds.typography.caption, "tabular-nums")}>
              {courseCompletedLessons}/{courseTotalLessons} lessons · {coursePercent}%
            </span>
          </div>
          <PremiumProgressBar value={coursePercent ?? 0} className="opacity-80" />
        </div>
      ) : null}

      <AnimatePresence mode="wait">
        {encouragement ? (
          <motion.p
            key={encouragement}
            initial={getPremiumFadeUpVariants().initial}
            animate={getPremiumFadeUpVariants().animate}
            exit={getPremiumFadeUpVariants().exit}
            className={cn(
              "flex items-center gap-1.5 text-xs font-medium text-primary",
              premiumMotionClassName,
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
