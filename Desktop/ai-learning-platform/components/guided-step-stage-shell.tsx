"use client"

import type { ReactNode } from "react"

import { Badge } from "@/components/ui/badge"
import {
  getGuidedStageConfig,
  getGuidedStageHeadline,
  type GuidedLearningStage,
} from "@/lib/guided-learning-stages"
import type { GuidedFlowStep } from "@/lib/lesson-guided-flow"
import { cn } from "@/lib/utils"

type Props = {
  stage: GuidedLearningStage
  flowStep: GuidedFlowStep
  stepIndex: number
  totalSteps: number
  children: ReactNode
  className?: string
  /** Teach sections scroll inside the card; practice/tutor panels manage their own regions. */
  scrollable?: boolean
  /** When false, only children render (keeps tutor mounted off-stage). */
  showChrome?: boolean
}

export function GuidedStepStageShell({
  stage,
  flowStep,
  stepIndex,
  totalSteps,
  children,
  className,
  scrollable = true,
  showChrome = true,
}: Props) {
  if (!showChrome) {
    return (
      <div className={cn("min-h-0", className)} data-guided-stage={stage} aria-hidden>
        {children}
      </div>
    )
  }

  const config = getGuidedStageConfig(stage)
  const headline = getGuidedStageHeadline(flowStep)

  return (
    <article
      className={cn(
        "rounded-2xl border-2 shadow-sm",
        config.borderClass,
        config.bgClass,
        className
      )}
      data-guided-stage={stage}
    >
      <header className="border-b border-border/40 px-4 py-3 md:px-5 md:py-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Badge variant="outline" className={cn("font-medium", config.badgeClass)}>
            {config.label}
          </Badge>
          <span className="text-xs tabular-nums text-muted-foreground">
            Step {stepIndex + 1} of {totalSteps}
          </span>
        </div>
        <h2 className="mt-2 text-lg font-semibold tracking-tight md:text-xl">
          {headline}
        </h2>
        <p className="mt-1 text-xs text-muted-foreground">{config.description}</p>
      </header>

      <div
        className={cn(
          "px-4 py-4 md:px-5 md:py-5",
          scrollable && "max-h-[min(48vh,26rem)] overflow-y-auto overscroll-contain"
        )}
      >
        {children}
      </div>
    </article>
  )
}
