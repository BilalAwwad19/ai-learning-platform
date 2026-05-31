/**
 * Guided coaching loop copy and ordering (display + feedback templates).
 * Evaluation rules stay in free-tutor-engine / session-engine.
 */

import type { FeedbackStatus } from "@/lib/tutor/feedback-engine"

export type CoachEncouragementTone = FeedbackStatus

const ENCOURAGEMENT: Record<CoachEncouragementTone, string[]> = {
  correct: ["Good thinking.", "Nice work.", "Exactly right."],
  partial: ["You're close.", "Good thinking.", "Almost there."],
  wrong: ["Let's refine this.", "Good start — let's tighten it.", "You're learning — try once more."],
}

const DEEPER_ON_SUCCESS = [
  "You connected the idea to what this lesson is building toward.",
  "That answer shows you can explain the concept, not just repeat it.",
]

const SIMPLIFIED_EXPLANATION_LEAD =
  "Keep it simple: name the idea in one sentence, then give one short example."

export function pickCoachEncouragement(
  status: CoachEncouragementTone,
  attemptNumber: number,
  seed = ""
): string {
  const pool = ENCOURAGEMENT[status]
  const index =
    Math.abs(
      (seed || `${status}-${attemptNumber}`).split("").reduce((a, c) => a + c.charCodeAt(0), 0)
    ) % pool.length
  const phrase = pool[index] ?? pool[0]
  if (status === "wrong" && attemptNumber >= 3) {
    return "You're closer than it looks. Let's refine this."
  }
  return phrase
}

export function buildAdaptiveExplanation(input: {
  status: FeedbackStatus
  feedback: string
  evaluation: string
  attemptNumber: number
}): string {
  const feedback = input.feedback.trim()
  const evaluation = input.evaluation.trim()

  if (input.status === "correct") {
    if (input.attemptNumber <= 1) {
      const deepen =
        DEEPER_ON_SUCCESS[input.attemptNumber % DEEPER_ON_SUCCESS.length] ??
        DEEPER_ON_SUCCESS[0]
      return [feedback, deepen].filter(Boolean).join(" ")
    }
    return feedback || evaluation
  }

  if (input.status === "partial") {
    if (input.attemptNumber >= 3) {
      return [SIMPLIFIED_EXPLANATION_LEAD, feedback || evaluation].filter(Boolean).join(" ")
    }
    return feedback || evaluation
  }

  if (input.attemptNumber >= 3) {
    return [SIMPLIFIED_EXPLANATION_LEAD, evaluation || feedback].filter(Boolean).join(" ")
  }
  if (input.attemptNumber === 2) {
    return evaluation || feedback
  }
  return feedback || evaluation
}

export function buildAdaptiveHintBody(
  hint: string | undefined,
  attemptNumber: number,
  status: FeedbackStatus
): string | null {
  if (status === "correct" || !hint?.trim()) return null
  const clean = hint.replace(/^Stronger hint:\s*/i, "").trim()
  if (attemptNumber <= 1) {
    return `Gentle nudge: ${clean}`
  }
  if (attemptNumber === 2) {
    return clean
  }
  return `Step-by-step: ${clean}`
}

export function buildMandatoryNextAction(input: {
  status: FeedbackStatus
  shouldAdvance: boolean
  nextStepLabel?: string
  isFinalStep?: boolean
}): string {
  if (input.shouldAdvance && input.nextStepLabel?.trim()) {
    return `Continue to ${input.nextStepLabel.trim()}.`
  }
  if (input.shouldAdvance) {
    return "Press Continue below to move to the next section."
  }
  if (input.status !== "correct") {
    return "Refine your answer in the box below, then submit again."
  }
  if (input.isFinalStep) {
    return "Review the lesson recap, then finish when you are ready."
  }
  return "When ready, continue to the next section using the button below."
}

/** Fixed coach response order for guided learning UI. */
export const COACHING_CYCLE_PHASES = [
  "question",
  "feedback",
  "explanation",
  "hint",
  "next_step",
] as const

export type CoachingCyclePhase = (typeof COACHING_CYCLE_PHASES)[number]
