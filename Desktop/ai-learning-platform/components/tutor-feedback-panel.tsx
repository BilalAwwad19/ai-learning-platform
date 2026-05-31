"use client"

import { TutorResponseView } from "@/components/tutor-response-view"
import { ds } from "@/lib/design-system"
import type { TutorCoachPresentationInput } from "@/lib/tutor/tutor-feedback-presenter"
import { cn } from "@/lib/utils"

export function TutorFeedbackPanel({
  presentation,
  score,
  className,
  recentPhrases,
}: {
  presentation: TutorCoachPresentationInput
  score: number
  className?: string
  recentPhrases?: string[]
}) {
  return (
    <div className={cn(ds.spacing.sectionStack, "space-y-5", className)}>
      <div className="flex items-center justify-center">
        <div
          className={cn(
            "relative flex h-20 w-20 flex-col items-center justify-center rounded-full border-2 shadow-inner",
            presentation.status === "correct" &&
              "border-emerald-500/40 bg-emerald-500/10",
            presentation.status === "partial" &&
              "border-amber-500/40 bg-amber-500/10",
            presentation.status === "wrong" && "border-border/60 bg-muted/30"
          )}
        >
          <span className={ds.typography.labelCaps}>Score</span>
          <span className={ds.typography.stat}>{score}</span>
          <span className={ds.typography.caption}>/10</span>
        </div>
      </div>

      <TutorResponseView
        presentation={presentation}
        recentPhrases={recentPhrases}
      />
    </div>
  )
}
