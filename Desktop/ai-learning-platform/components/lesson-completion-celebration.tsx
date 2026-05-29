"use client"

import { AnimatePresence, motion } from "framer-motion"
import { CheckCircle2, Trophy } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  GUIDED_STEP_FADE_DURATION_S,
  guidedStepEase,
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
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 6 }}
          transition={{
            duration: GUIDED_STEP_FADE_DURATION_S,
            ease: guidedStepEase,
          }}
          className={cn(
            "rounded-xl border border-primary/25 bg-gradient-to-b from-primary/10 via-background to-background p-4 shadow-sm",
            className
          )}
        >
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary/15">
              <CheckCircle2 className="h-6 w-6 text-primary" aria-hidden />
            </div>
            <div className="min-w-0 flex-1 space-y-1">
              <p className="text-sm font-semibold text-foreground">Lesson completed</p>
              <p className="text-xs text-muted-foreground truncate">{lessonTitle}</p>
              <p className="flex items-center gap-1.5 pt-1 text-sm">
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
