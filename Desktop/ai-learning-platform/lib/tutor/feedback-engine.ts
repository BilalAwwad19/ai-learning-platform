/**
 * Authoritative tutor response copy/templates.
 * Used by lib/tutor/free-tutor-engine.ts only — DO NOT DUPLICATE LOGIC HERE in routes or UI.
 */
import { pickCoachEncouragement } from "@/lib/tutor/tutor-coaching-cycle"
import type { LessonDifficulty } from "@/lib/types"

export type FeedbackStatus = "correct" | "partial" | "wrong"
export type FeedbackConceptType =
  | "practice"
  | "quiz"
  | "core_idea"
  | "application"
  | "general"

export type FeedbackEngineInput = {
  status: FeedbackStatus
  attemptNumber: number
  difficulty: LessonDifficulty
  conceptType: FeedbackConceptType
  recentFeedbacks?: string[]
}

type TemplateBank = {
  opener: string[]
  bridge: string[]
}

const TEMPLATES: Record<FeedbackStatus, TemplateBank> = {
  correct: {
    opener: ["Exactly right.", "Yes — that's the core idea.", "Nice work."],
    bridge: [
      "You matched what this step checks for.",
      "Your answer lines up with the lesson goal.",
    ],
  },
  partial: {
    opener: [
      "You're close — add the core idea in one clear sentence.",
      "Good start. Tighten the explanation with a lesson term.",
      "Almost there. One key piece is still missing.",
    ],
    bridge: [
      "Name the concept, then add one short example.",
      "Use a term from the explanation section.",
    ],
  },
  wrong: {
    opener: [
      "Not quite yet — start with the main concept.",
      "The key idea isn't clear yet.",
      "Reset to the lesson's core definition first.",
    ],
    bridge: [
      "One sentence: what it is. One sentence: a simple example.",
      "Check the explanation section, then answer again.",
    ],
  },
}

function rotateIndex(seed: string, length: number): number {
  let hash = 0
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) % 2147483647
  }
  return Math.abs(hash) % Math.max(1, length)
}

function chooseNonRepeating(
  options: string[],
  recentFeedbacks: string[],
  seed: string
): string {
  const loweredRecent = recentFeedbacks.map((entry) => entry.toLowerCase())
  const filtered = options.filter(
    (candidate) =>
      !loweredRecent.some((recent) => recent.includes(candidate.toLowerCase()))
  )
  const pool = filtered.length > 0 ? filtered : options
  return pool[rotateIndex(seed, pool.length)] ?? options[0] ?? ""
}

export function generateTutorFeedback(input: FeedbackEngineInput): string {
  const bank = TEMPLATES[input.status]
  const recentFeedbacks = input.recentFeedbacks ?? []
  const seedBase = `${input.status}-${input.attemptNumber}-${input.difficulty}-${input.conceptType}`
  const encouragement = pickCoachEncouragement(
    input.status,
    input.attemptNumber,
    seedBase
  )
  const bridge = chooseNonRepeating(bank.bridge, recentFeedbacks, `${seedBase}-bridge`)
  return [encouragement, bridge].filter(Boolean).join(" ")
}

