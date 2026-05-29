/**
 * Authoritative adaptive difficulty transitions.
 * Call only from lib/tutor/session-engine.ts — DO NOT DUPLICATE LOGIC HERE.
 */
import type { LessonDifficulty } from "@/lib/types"

export type AdaptiveDifficultyInput = {
  currentDifficulty: LessonDifficulty
  mistakeFrequency: number
  responseSpeedMs: number
  hintsUsed: number
  succeeded: boolean
}

const ORDER: LessonDifficulty[] = ["basic", "intermediate", "advanced"]

function toIndex(level: LessonDifficulty): number {
  return Math.max(0, ORDER.indexOf(level))
}

function fromIndex(index: number): LessonDifficulty {
  return ORDER[Math.min(ORDER.length - 1, Math.max(0, index))]
}

/**
 * Smooth adaptive difficulty:
 * - struggles decrease pressure gradually
 * - success increases complexity gradually
 * - never jumps by more than one tier per update
 */
export function getNextAdaptiveDifficulty(
  input: AdaptiveDifficultyInput
): LessonDifficulty {
  const currentIndex = toIndex(input.currentDifficulty)
  const slowResponse = input.responseSpeedMs > 45000
  const fastResponse = input.responseSpeedMs > 0 && input.responseSpeedMs < 12000
  const manyMistakes = input.mistakeFrequency >= 2
  const heavyHintUse = input.hintsUsed >= 2

  let delta = 0

  if (!input.succeeded || manyMistakes || heavyHintUse || slowResponse) {
    delta = -1
  } else if (input.succeeded && fastResponse && input.hintsUsed === 0 && !manyMistakes) {
    delta = 1
  }

  // Smoothing guard: one step max change per update.
  const nextIndex = currentIndex + Math.max(-1, Math.min(1, delta))
  return fromIndex(nextIndex)
}

