/**
 * SOURCE OF TRUTH — DO NOT DUPLICATE LOGIC
 * Tutor evaluation, progress, mistakes, and difficulty. Routes/UI call POST /api/tutor/session only.
 */
import type { SupabaseClient } from "@supabase/supabase-js"
import { resolveStructuredPracticeQuizQuestion } from "@/lib/lesson-sections"
import { getNextAdaptiveDifficulty } from "@/lib/tutor/difficulty-engine"
import {
  freeTutorEngine,
  type FreeTutorEngineOutput,
} from "@/lib/tutor/free-tutor-engine"
import { pickCoachEncouragement } from "@/lib/tutor/tutor-coaching-cycle"
import { getWeakConcepts, trackMistake } from "@/lib/tutor/mistakes-manager"
import { upsertUserLessonStateAfterTurn } from "@/lib/ai-tutor/user-lesson-state"
import {
  getProgress,
  syncCurrentStep,
  updateProgress,
  type UserLessonProgressRow,
} from "@/lib/tutor/progress-manager"

export type TutorSessionStepInput = {
  stepNumber: number
  title: string
  objective: string
  bodyMarkdown: string
  mode: "practice" | "quiz" | "orientation" | "core_ideas" | "check_understanding"
  estimatedDifficulty?: "basic" | "intermediate" | "advanced"
}

export type TutorSessionSubmitInput = {
  userId: string
  lessonId: string
  maxSteps: number
  step: TutorSessionStepInput
  userAnswer: string
  attemptCount: number
  responseSpeedMs: number
  sessionDifficulty: "basic" | "intermediate" | "advanced"
  recentFeedbacks: string[]
}

const TUTOR_SCORE_BY_STATUS = {
  correct: 10,
  partial: 6,
  wrong: 2,
} as const

const TUTOR_EVALUATION_BY_STATUS = {
  correct: "Your answer includes the core idea this step expects.",
  partial: "You have part of the idea — add the missing lesson term or example.",
  wrong: "The main concept from this step is not clear in your answer yet.",
} as const

export type TutorSubmitUiPayload = {
  feedback: string
  evaluation: string
  score: number
  current_step: number
  next_step: number
  next_step_label: string
  should_advance: boolean
  hint: string
  evaluation_source: "rule"
  status: FreeTutorEngineOutput["status"]
  encouragement: string
  attempt_count: number
}

/** Maps engine output to UI feedback panel fields (render-only consumers). */
export function buildTutorSubmitUiPayload(
  engineResult: FreeTutorEngineOutput,
  submittedStep: number,
  context?: {
    maxSteps?: number
    stepTitle?: string
    attemptCount?: number
  }
): TutorSubmitUiPayload {
  const maxSteps = context?.maxSteps ?? submittedStep
  const nextStep = engineResult.nextStep
  const isFinal = nextStep >= maxSteps && engineResult.shouldAdvance
  const nextLabel = isFinal
    ? "Lesson recap"
    : context?.stepTitle?.trim()
      ? `Step ${nextStep}: ${context.stepTitle.trim()}`
      : `Step ${nextStep}`

  const attemptCount = Math.max(1, context?.attemptCount ?? 1)

  return {
    feedback: engineResult.feedback,
    evaluation: TUTOR_EVALUATION_BY_STATUS[engineResult.status],
    score: TUTOR_SCORE_BY_STATUS[engineResult.status],
    current_step: submittedStep,
    next_step: nextStep,
    next_step_label: nextLabel,
    should_advance: engineResult.shouldAdvance,
    hint: engineResult.hint ?? "",
    evaluation_source: "rule",
    status: engineResult.status,
    encouragement: pickCoachEncouragement(engineResult.status, attemptCount),
    attempt_count: attemptCount,
  }
}

function inferConceptFromStep(
  step: TutorSessionStepInput
): "break" | "loops" | "conditionals" {
  const source = `${step.title} ${step.objective} ${step.bodyMarkdown}`.toLowerCase()
  if (source.includes("break")) return "break"
  if (source.includes("loop") || source.includes("for ") || source.includes("while ")) {
    return "loops"
  }
  return "conditionals"
}

function buildExpectedAnswers(step: TutorSessionStepInput): string[] {
  if (step.mode === "practice" || step.mode === "quiz") {
    return resolveStructuredPracticeQuizQuestion({
      sectionType: step.mode,
      content: step.bodyMarkdown,
      explanationText: step.objective,
      lessonTitle: step.title,
    }).expectedAnswers
  }
  return [step.objective, step.title].filter((entry) => entry.trim().length > 0)
}

function buildHints(step: TutorSessionStepInput): string[] {
  if (step.mode === "practice" || step.mode === "quiz") {
    return resolveStructuredPracticeQuizQuestion({
      sectionType: step.mode,
      content: step.bodyMarkdown,
      explanationText: step.objective,
      lessonTitle: step.title,
    }).hints
  }
  return [
    "Think about the explanation section and restate the core idea.",
    step.objective || "Use one clear concept from this lesson.",
  ].filter((entry) => entry.trim().length > 0)
}

export type TutorSessionSnapshot = {
  progress: UserLessonProgressRow | null
  currentStep: number
  masteryScore: number
  completed: boolean
}

export async function loadTutorSessionSnapshot(
  supabase: SupabaseClient,
  userId: string,
  lessonId: string,
  maxSteps: number
): Promise<TutorSessionSnapshot> {
  const safeMax = Math.max(1, Math.floor(maxSteps || 1))
  const progress = await getProgress(supabase, userId, lessonId)
  const currentStep = progress
    ? Math.min(Math.max(1, progress.current_step), safeMax)
    : 1
  return {
    progress,
    currentStep,
    masteryScore: progress?.mastery_score ?? 0,
    completed: progress?.completed === true,
  }
}

export async function syncTutorSessionStep(
  supabase: SupabaseClient,
  input: {
    userId: string
    lessonId: string
    currentStep: number
    maxSteps: number
  }
) {
  const progressUpdate = await syncCurrentStep(supabase, input)
  const progress =
    progressUpdate.row ??
    (await getProgress(supabase, input.userId, input.lessonId))

  const stateUpsert = await upsertUserLessonStateAfterTurn({
    supabase,
    userId: input.userId,
    lessonId: input.lessonId,
    totalSteps: input.maxSteps,
    submittedStep: input.currentStep,
    shouldAdvance: false,
    completedStructuredLesson: progress?.completed === true,
    scoreOneToTen: 1,
  })
  if (stateUpsert.error) {
    console.error("[tutor-session] user_lesson_state sync failed:", stateUpsert.error.message)
  }

  return { progress, error: progressUpdate.error }
}

export async function evaluateTutorSubmission(
  supabase: SupabaseClient,
  input: TutorSessionSubmitInput
) {
  const concept = inferConceptFromStep(input.step)
  const weakConceptsBefore = await getWeakConcepts(supabase, input.userId, input.lessonId)
  const conceptMistakes =
    weakConceptsBefore.find((entry) => entry.concept === concept)?.mistake_count ?? 0

  const adaptiveAttempt = input.attemptCount + conceptMistakes
  const engineResult = freeTutorEngine.evaluate({
    question: input.step.bodyMarkdown || input.step.objective || input.step.title,
    userAnswer: input.userAnswer,
    expectedAnswers: buildExpectedAnswers(input.step),
    hints: buildHints(input.step),
    stepIndex: input.step.stepNumber,
    maxSteps: input.maxSteps,
    attemptCount: adaptiveAttempt,
    difficulty: input.sessionDifficulty,
    conceptType: input.step.mode === "quiz" ? "quiz" : "practice",
    recentFeedbacks: input.recentFeedbacks,
  })

  if (engineResult.status !== "correct") {
    await trackMistake(supabase, {
      userId: input.userId,
      lessonId: input.lessonId,
      concept,
      wrongAnswer: input.userAnswer,
    })
  }

  const nextDifficulty = getNextAdaptiveDifficulty({
    currentDifficulty: input.sessionDifficulty,
    mistakeFrequency: conceptMistakes,
    responseSpeedMs: input.responseSpeedMs,
    hintsUsed: engineResult.hint ? 1 : 0,
    succeeded: engineResult.status === "correct",
  })

  const progressUpdate = await updateProgress(supabase, {
    userId: input.userId,
    lessonId: input.lessonId,
    currentStep: engineResult.nextStep,
    maxSteps: input.maxSteps,
    isCorrect: engineResult.status === "correct" || engineResult.shouldAdvance,
    masteryThreshold: 70,
  })
  const progress = progressUpdate.row ?? (await getProgress(supabase, input.userId, input.lessonId))
  const weakConceptsAfter = await getWeakConcepts(supabase, input.userId, input.lessonId)

  const stateUpsert = await upsertUserLessonStateAfterTurn({
    supabase,
    userId: input.userId,
    lessonId: input.lessonId,
    totalSteps: input.maxSteps,
    submittedStep: input.step.stepNumber,
    shouldAdvance: engineResult.shouldAdvance,
    completedStructuredLesson: progress?.completed === true,
    scoreOneToTen: TUTOR_SCORE_BY_STATUS[engineResult.status],
  })
  if (stateUpsert.error) {
    console.error("[tutor-session] user_lesson_state upsert failed:", stateUpsert.error.message)
  }

  return {
    engineResult,
    ui: buildTutorSubmitUiPayload(engineResult, input.step.stepNumber, {
      maxSteps: input.maxSteps,
      attemptCount: adaptiveAttempt,
    }),
    concept,
    conceptMistakes,
    nextDifficulty,
    progress,
    weakConcepts: weakConceptsAfter,
  }
}

