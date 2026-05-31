/**
 * Presentation-only encouragement pools (UI copy — not evaluation logic).
 */

import type { TutorFeedbackStatus } from '@/lib/tutor/tutor-feedback-presenter'

const OPENERS: Record<TutorFeedbackStatus, readonly string[]> = {
  correct: [
    "Nice — that's on track.",
    "You've got the core idea.",
    'Strong answer.',
    'That lines up well with the lesson.',
    'Clear thinking here.',
  ],
  partial: [
    "You're close — let's sharpen it.",
    'Good start. A little more precision will help.',
    'Almost there — one small tweak.',
    "You're on the right track — let's tighten it.",
  ],
  wrong: [
    "Not quite yet — let's work through it together.",
    "Good effort. We'll adjust this step by step.",
    "Let's revisit the idea and try again.",
    'No worries — mistakes are part of learning.',
  ],
}

const CLOSERS: Record<TutorFeedbackStatus, readonly string[]> = {
  correct: [
    'Keep that momentum going.',
    "You're building real understanding here.",
    'Ready for the next piece when you are.',
  ],
  partial: [
    'A small revision will get you there.',
    "You're closer than it feels — try once more.",
    'Take your time and refine your answer.',
  ],
  wrong: [
    "I'm here to help — try again when you're ready.",
    'Use the hint below if you get stuck.',
    'Every attempt sharpens the concept.',
  ],
}

function hashSeed(seed: string): number {
  return seed.split('').reduce((acc, c) => acc + c.charCodeAt(0), 0)
}

function pickFromPool(
  pool: readonly string[],
  seed: string,
  recent: Set<string>
): string {
  for (let offset = 0; offset < pool.length; offset++) {
    const candidate = pool[(hashSeed(seed) + offset) % pool.length]
    if (!recent.has(candidate)) return candidate
  }
  return pool[hashSeed(seed) % pool.length]
}

export function pickTutorOpener(
  status: TutorFeedbackStatus,
  attemptNumber: number,
  seed: string,
  recentPhrases: string[] = []
): string {
  if (status === 'wrong' && attemptNumber >= 3) {
    return "You're closer than it feels — let's refine this together."
  }
  const recent = new Set(recentPhrases)
  return pickFromPool(OPENERS[status], `${status}-opener-${attemptNumber}-${seed}`, recent)
}

export function pickTutorEncouragementCloser(
  status: TutorFeedbackStatus,
  attemptNumber: number,
  seed: string,
  recentPhrases: string[] = []
): string {
  const recent = new Set(recentPhrases)
  return pickFromPool(
    CLOSERS[status],
    `${status}-closer-${attemptNumber}-${seed}`,
    recent
  )
}
