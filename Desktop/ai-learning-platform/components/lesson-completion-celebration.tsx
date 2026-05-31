"use client"

import { AnimatePresence, motion } from "framer-motion"
import { CheckCircle2, Trophy } from "lucide-react"

import { Button } from "@/components/ui/button"
import { ds } from "@/lib/design-system"
import {
  getCompletionCelebrationVariants,
  premiumMotionClassName,
} from "@/lib/guided-step-transition"
import { cn } from "@/lib/utils"

export type LessonCompletionCelebrationProps = {
  open: boolean
  lessonTitle: string
  masteryPercent: number
  onDismiss?: () => void
  className?: string
}

export function LessonCompletionCelebration({
  open,
  lessonTitle,
  masteryPercent,
  onDismiss,
  className,
}: LessonCompletionCelebrationProps) {
  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          role="status"
          initial={getCompletionCelebrationVariants().initial}
          animate={getCompletionCelebrationVariants().animate}
          exit={getCompletionCelebrationVariants().exit}
          className={cn(
            ds.surface.celebration,
            ds.learning.panelPad,
            premiumMotionClassName,
            className
          )}
        >
          <div className={cn("flex items-start", ds.spacing.grid)}>
            <div className={cn(ds.surface.iconBoxLg, "rounded-full bg-primary/15")}>
              <CheckCircle2 className="h-6 w-6 text-primary" aria-hidden />
            </div>
            <div className={cn("min-w-0 flex-1", ds.learning.stackTight)}>
              <p className={ds.typography.subsectionTitle}>Lesson completed</p>
              <p className={cn(ds.typography.caption, "truncate")}>{lessonTitle}</p>
              <p className={cn("flex items-center gap-1.5 pt-1", ds.typography.body)}>
                <Trophy className="h-4 w-4 text-amber-600 dark:text-amber-400" aria-hidden />
                <span>
                  Mastery score:{" "}
                  <strong className="font-semibold tabular-nums text-foreground">
                    {Math.round(masteryPercent)}%
                  </strong>
                </span>
              </p>
            </div>
          </div>
          {onDismiss ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="mt-3 w-full text-xs"
              onClick={onDismiss}
            >
              Continue
            </Button>
          ) : null}
        </motion.div>
      ) : null}
    </AnimatePresence>
  )
}
