"use client"

import { TutorResponseView } from "@/components/tutor-response-view"
import type { TutorCoachPresentationInput } from "@/lib/tutor/tutor-feedback-presenter"

/** Conversational tutor thread (Coursiv-style). */
export function TutorCoachThread({
  userAnswer,
  presentation,
  score,
  className,
  recentPhrases,
}: {
  userAnswer?: string
  presentation: TutorCoachPresentationInput
  score?: number
  className?: string
  recentPhrases?: string[]
}) {
  return (
    <TutorResponseView
      presentation={presentation}
      userAnswer={userAnswer}
      score={score}
      className={className}
      recentPhrases={recentPhrases}
    />
  )
}
