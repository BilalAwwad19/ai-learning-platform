"use client"

/**
 * Single source of truth for guided stage chrome (badge, headline, step counter).
 * Body content is rendered by children — typically LessonSectionRenderer contentOnly
 * or LessonAiLearningMode inside GuidedLessonFlow.
 */

import type { ReactNode } from "react"

import { Badge } from "@/components/ui/badge"
import {
  getGuidedStageConfig,
  getGuidedStageHeadline,
  type GuidedLearningStage,
} from "@/lib/guided-learning-stages"
import {
  GUIDED_STAGE_BODY_PADDING,
  GUIDED_STAGE_HEADER_PADDING,
  GUIDED_STAGE_SCROLL_MAX,
} from "@/lib/guided-layout"
import { LESSON_READING_CONTAINER } from "@/lib/lesson-reading"
import { ds } from "@/lib/design-system"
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
        ds.learning.stageShell,
        ds.border.default,
        config.borderClass,
        config.bgClass,
        className
      )}
      data-guided-stage={stage}
    >
      <header
        className={cn("border-b", ds.border.subtle, GUIDED_STAGE_HEADER_PADDING)}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Badge variant="outline" className={cn("font-medium", config.badgeClass)}>
            {config.label}
          </Badge>
          <span className="text-xs tabular-nums text-muted-foreground">
            Step {stepIndex + 1} of {totalSteps}
          </span>
        </div>
        <h2 className={cn(ds.typography.cardTitle, "mt-2 md:text-xl")}>
          {headline}
        </h2>
        <p className={cn(ds.typography.caption, "mt-1 leading-relaxed")}>
          {config.description}
        </p>
      </header>

      <div
        className={cn(
          GUIDED_STAGE_BODY_PADDING,
          scrollable &&
            `${GUIDED_STAGE_SCROLL_MAX} overflow-y-auto overscroll-contain scroll-smooth`
        )}
      >
        <div className={LESSON_READING_CONTAINER}>{children}</div>
      </div>
    </article>
  )
}
