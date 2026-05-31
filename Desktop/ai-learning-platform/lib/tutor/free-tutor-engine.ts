/**
 * Authoritative rule-based evaluation (status, feedback, hints, advance rules).
 * Invoke only via lib/tutor/session-engine.ts — DO NOT DUPLICATE LOGIC HERE in API routes or UI.
 */
import { generateTutorFeedback, type FeedbackConceptType } from "@/lib/tutor/feedback-engine"
import type { LessonDifficulty } from "@/lib/types"

export type FreeTutorEngineInput = {
  question: string
  userAnswer: string
  expectedAnswers: string[]
  hints: string[]
  stepIndex: number
  maxSteps: number
  /**
   * Optional caller-provided attempt count for the current step.
   * 1 = first attempt, 2 = second attempt, 3+ = stronger explanation.
   */
  attemptCount?: number
  difficulty?: LessonDifficulty
  conceptType?: FeedbackConceptType
  recentFeedbacks?: string[]
}

export type FreeTutorEngineOutput = {
  status: "correct" | "wrong" | "partial"
  feedback: string
  hint?: string
  nextStep: number
  shouldAdvance: boolean
}

function normalizeText(value: string): string {
  return value.toLowerCase().trim().replace(/[^\w\s]/g, " ")
}

function tokenize(value: string): string[] {
  return normalizeText(value)
    .split(/\s+/)
    .map((token) => token.trim())
    .filter(Boolean)
}

function uniqueTokens(value: string): Set<string> {
  return new Set(tokenize(value))
}

function buildExpectedKeywordSet(expectedAnswers: string[]): Set<string> {
  const keywords = new Set<string>()
  for (const answer of expectedAnswers) {
    for (const token of tokenize(answer)) {
      if (token.length >= 3) keywords.add(token)
    }
  }
  return keywords
}

function hasExactOrContainsMatch(
  normalizedUserAnswer: string,
  expectedAnswers: string[]
): boolean {
  if (!normalizedUserAnswer) return false
  return expectedAnswers.some((candidate) => {
    const normalizedCandidate = normalizeText(candidate)
    if (!normalizedCandidate) return false
    return (
      normalizedUserAnswer === normalizedCandidate ||
      normalizedUserAnswer.includes(normalizedCandidate)
    )
  })
}

function countKeywordOverlap(
  userAnswer: string,
  expectedAnswers: string[]
): { matched: number; total: number } {
  const userTokens = uniqueTokens(userAnswer)
  const expectedKeywords = buildExpectedKeywordSet(expectedAnswers)
  if (expectedKeywords.size === 0) {
    return { matched: 0, total: 0 }
  }

  let matched = 0
  for (const keyword of expectedKeywords) {
    if (userTokens.has(keyword)) matched += 1
  }

  return { matched, total: expectedKeywords.size }
}

function resolveProgressiveHint(
  hints: string[],
  attemptCount: number,
  question: string
): string {
  const cleanHints = hints.map((hint) => hint.trim()).filter(Boolean)
  const fallbackGentle =
    cleanHints[0] ?? "Look at the lesson explanation and name the core idea."
  const fallbackDirect =
    cleanHints[1] ?? cleanHints[0] ?? "Use one key term from the explanation section."
  const fallbackScaffold =
    cleanHints[2] ??
    cleanHints[1] ??
    cleanHints[0] ??
    `Define the idea in one sentence, relate it to this step, then add one simple example.`

  if (attemptCount <= 1) {
    return fallbackGentle
  }
  if (attemptCount === 2) {
    return fallbackDirect
  }
  const shortQ =
    question.length > 80 ? `${question.slice(0, 77).trim()}…` : question
  return `${fallbackScaffold} (Prompt: ${shortQ})`
}

export function runFreeTutorEngine(
  input: FreeTutorEngineInput
): FreeTutorEngineOutput {
  const question = input.question.trim()
  const userAnswer = input.userAnswer.trim()
  const expectedAnswers = input.expectedAnswers.map((value) => value.trim()).filter(Boolean)
  const stepIndex = Number.isFinite(input.stepIndex) ? Math.max(0, input.stepIndex) : 0
  const maxSteps = Number.isFinite(input.maxSteps) ? Math.max(1, input.maxSteps) : 1
  const attemptCount = Number.isFinite(input.attemptCount)
    ? Math.max(1, Math.floor(input.attemptCount as number))
    : 1
  const difficulty: LessonDifficulty =
    input.difficulty === "advanced" ||
    input.difficulty === "intermediate" ||
    input.difficulty === "basic"
      ? input.difficulty
      : "basic"
  const conceptType = input.conceptType ?? "general"
  const recentFeedbacks = input.recentFeedbacks ?? []

  const normalizedUserAnswer = normalizeText(userAnswer)
  const isCorrect = hasExactOrContainsMatch(normalizedUserAnswer, expectedAnswers)

  if (isCorrect) {
    const nextStep = Math.min(stepIndex + 1, maxSteps)
    return {
      status: "correct",
      feedback: generateTutorFeedback({
        status: "correct",
        attemptNumber: attemptCount,
        difficulty,
        conceptType,
        recentFeedbacks,
      }),
      nextStep,
      shouldAdvance: true,
    }
  }

  const overlap = countKeywordOverlap(userAnswer, expectedAnswers)
  const overlapRatio = overlap.total > 0 ? overlap.matched / overlap.total : 0
  const hint = resolveProgressiveHint(input.hints, attemptCount, question)

  if (overlapRatio >= 0.3) {
    return {
      status: "partial",
      feedback: generateTutorFeedback({
        status: "partial",
        attemptNumber: attemptCount,
        difficulty,
        conceptType,
        recentFeedbacks,
      }),
      hint,
      nextStep: stepIndex,
      shouldAdvance: false,
    }
  }

  return {
    status: "wrong",
    feedback: generateTutorFeedback({
      status: "wrong",
      attemptNumber: attemptCount,
      difficulty,
      conceptType,
      recentFeedbacks,
    }),
    hint,
    nextStep: stepIndex,
    shouldAdvance: false,
  }
}

export const freeTutorEngine = {
  evaluate: runFreeTutorEngine,
}

