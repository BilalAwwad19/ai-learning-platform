/**
 * Authoritative tutor response copy/templates.
 * Used by lib/tutor/free-tutor-engine.ts only — DO NOT DUPLICATE LOGIC HERE in routes or UI.
 */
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
    opener: [
      "Exactly right.",
      "Yes — that's correct because your answer captures the key point.",
      "Perfect, you understood the concept.",
    ],
    bridge: [
      "You can move to the next step confidently.",
      "Your reasoning matches the lesson objective.",
      "You connected idea and application well.",
    ],
  },
  partial: {
    opener: [
      "You're close, but remember to include the core idea explicitly.",
      "Good start — now tighten the explanation.",
      "Almost there. Your answer has part of the concept.",
    ],
    bridge: [
      "Add one precise term from the lesson explanation.",
      "Include one concrete example to complete your answer.",
      "Focus on why the concept works, not only what it is.",
    ],
  },
  wrong: {
    opener: [
      "Not quite, think about the main concept first.",
      "You're close, but remember the lesson's key idea.",
      "Almost — the key idea is still missing.",
    ],
    bridge: [
      "Start by defining the concept in one sentence.",
      "Re-read the explanation section and map your answer to it.",
      "Try again with one clear definition and one simple use case.",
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

function buildAdaptiveBridge(input: FeedbackEngineInput): string {
  const difficultyHint =
    input.difficulty === "advanced"
      ? "This is an advanced step, so precision matters."
      : input.difficulty === "intermediate"
        ? "Aim for a clear concept plus a practical example."
        : "Keep it simple and direct."

  const conceptHint =
    input.conceptType === "quiz"
      ? "Treat this like a quick check: pick the most accurate idea."
      : input.conceptType === "practice"
        ? "Focus on applying the concept, not just naming it."
        : "Anchor your answer in the lesson concept."

  if (input.status === "correct") {
    return `${difficultyHint} ${conceptHint}`
  }
  if (input.status === "partial") {
    return `Nice progress on attempt ${input.attemptNumber}. ${conceptHint}`
  }
  return `Attempt ${input.attemptNumber}: reset to the core definition first. ${conceptHint}`
}

export function generateTutorFeedback(input: FeedbackEngineInput): string {
  const bank = TEMPLATES[input.status]
  const recentFeedbacks = input.recentFeedbacks ?? []
  const seedBase = `${input.status}-${input.attemptNumber}-${input.difficulty}-${input.conceptType}`
  const opener = chooseNonRepeating(bank.opener, recentFeedbacks, `${seedBase}-opener`)
  const bridge = chooseNonRepeating(bank.bridge, recentFeedbacks, `${seedBase}-bridge`)
  const adaptive = buildAdaptiveBridge(input)
  return [opener, bridge, adaptive].filter(Boolean).join(" ")
}

