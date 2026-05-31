"use client"

import { Check } from "lucide-react"
import { motion } from "framer-motion"

import {
  buildGuidedStageRail,
  getActiveRailSegmentIndex,
  getGuidedStageConfig,
} from "@/lib/guided-learning-stages"
import type { GuidedFlowStep } from "@/lib/lesson-guided-flow"
import {
  premiumMotionClassName,
  premiumProgressTransition,
} from "@/lib/guided-step-transition"
import { cn } from "@/lib/utils"

type Props = {
  flowSteps: GuidedFlowStep[]
  currentStepIndex: number
  compact?: boolean
  className?: string
}

export function GuidedLearningStageRail({
  flowSteps,
  currentStepIndex,
  compact = false,
  className,
}: Props) {
  const segments = buildGuidedStageRail(flowSteps)
  const activeSegmentIndex = getActiveRailSegmentIndex(
    segments,
    currentStepIndex,
    flowSteps
  )

  if (segments.length <= 1) return null

  return (
    <nav
      aria-label="Lesson stages"
      className={cn("w-full", className)}
    >
      <ol
        className={cn(
          "flex items-center gap-0 overflow-x-auto pb-1 scrollbar-none",
          compact && "gap-0"
        )}
      >
        {segments.map((segment, index) => {
          const config = getGuidedStageConfig(segment.stage)
          const isActive = index === activeSegmentIndex
          const isPast = index < activeSegmentIndex

          return (
            <li
              key={segment.stage}
              className="flex min-w-0 flex-1 items-center last:flex-none"
            >
              <div
                className={cn(
                  "flex min-w-0 flex-col items-center gap-1 px-1",
                  compact ? "px-0.5" : "px-1.5"
                )}
              >
                <motion.span
                  className={cn(
                    "flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 text-[10px] font-semibold",
                    isActive && "border-primary bg-primary text-primary-foreground",
                    isPast && !isActive && "border-primary/50 bg-primary/20 text-primary",
                    !isActive &&
                      !isPast &&
                      "border-muted-foreground/30 bg-muted/40 text-muted-foreground",
                    premiumMotionClassName
                  )}
                  aria-current={isActive ? "step" : undefined}
                  animate={{
                    scale: isActive ? 1.04 : 1,
                    opacity: isActive || isPast ? 1 : 0.72,
                  }}
                  transition={premiumProgressTransition}
                >
                  {isPast ? (
                    <Check className="h-3 w-3" aria-hidden />
                  ) : (
                    <span
                      className={cn(
                        "h-2 w-2 rounded-full",
                        isActive ? "bg-primary-foreground" : config.dotClass,
                        !isActive && !isPast && "opacity-50"
                      )}
                    />
                  )}
                </motion.span>
                <motion.span
                  className={cn(
                    "max-w-[4.5rem] truncate text-center text-[10px] font-medium leading-tight sm:max-w-[5.5rem] sm:text-[11px]",
                    isActive ? "text-foreground" : "text-muted-foreground",
                    premiumMotionClassName
                  )}
                  animate={{ opacity: isActive ? 1 : 0.65 }}
                  transition={premiumProgressTransition}
                >
                  {config.label}
                </motion.span>
              </div>
              {index < segments.length - 1 ? (
                <div
                  className={cn(
                    "mx-0.5 h-0.5 min-w-[0.75rem] flex-1 rounded-full",
                    index < activeSegmentIndex ? "bg-primary/50" : "bg-muted"
                  )}
                  aria-hidden
                />
              ) : null}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
