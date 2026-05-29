import type { TutorLessonPlan } from '@/lib/ai-tutor/types'
import type { TutorStructuredResponse } from '@/lib/ai-tutor/response-schema'

export class LessonEngineError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'LessonEngineError'
  }
}

/** Minimum score before permitting advancement when the model requests it */
export const DEFAULT_MIN_SCORE_TO_ADVANCE = 70

export interface ProgressionContext {
  lessonPlan: TutorLessonPlan
  currentStepNumber: number
  modelOutput: TutorStructuredResponse
  minScoreToAdvance?: number
}

export interface ProgressionResult {
  response: TutorStructuredResponse
  advancementBlocked: boolean
  blockReason?: string
  /** True when the learner satisfied the final structured step (lesson tutor flow done) */
  completedStructuredLesson?: boolean
}

export function validateLessonPlan(plan: TutorLessonPlan): void {
  if (!plan.steps.length) {
    throw new LessonEngineError('Lesson plan has no steps')
  }

  const sorted = [...plan.steps].sort((a, b) => a.stepNumber - b.stepNumber)
  for (let i = 0; i < sorted.length; i++) {
    const expected = i + 1
    if (sorted[i].stepNumber !== expected) {
      throw new LessonEngineError(
        `Lesson steps must be contiguous starting at 1; expected step ${expected}, got ${sorted[i].stepNumber}`
      )
    }
  }
}

export function getStepDefinition(
  plan: TutorLessonPlan,
  stepNumber: number
): (typeof plan.steps)[number] {
  validateLessonPlan(plan)
  const step = plan.steps.find((s) => s.stepNumber === stepNumber)
  if (!step) {
    throw new LessonEngineError(`Unknown step ${stepNumber} for lesson ${plan.lessonId}`)
  }
  return step
}

export function getTotalSteps(plan: TutorLessonPlan): number {
  validateLessonPlan(plan)
  return plan.steps.length
}

/** Step count without throwing when the plan has no practice/quiz sections. */
export function getTotalStepsSafe(plan: TutorLessonPlan): number {
  return plan.steps.length
}

export function isTerminalStep(plan: TutorLessonPlan, stepNumber: number): boolean {
  return stepNumber >= getTotalSteps(plan)
}

export function assertActiveStep(plan: TutorLessonPlan, stepNumber: number): void {
  getStepDefinition(plan, stepNumber)
}

/**
 * Applies progression gates so advancement is sequential and score-backed.
 * On the final step there is no higher step number — mastery clears `should_advance`
 * but `next_step` stays at the terminal index.
 */
export function applyProgressionGates(ctx: ProgressionContext): ProgressionResult {
  const minScore = ctx.minScoreToAdvance ?? DEFAULT_MIN_SCORE_TO_ADVANCE
  const total = getTotalSteps(ctx.lessonPlan)
  const cur = ctx.currentStepNumber

  if (cur > total) {
    throw new LessonEngineError(`Step ${cur} is beyond plan length ${total}`)
  }

  let response: TutorStructuredResponse = { ...ctx.modelOutput }
  response.score = Math.min(100, Math.max(0, Math.round(response.score)))

  const onLastStep = cur === total

  if (onLastStep) {
    let advancementBlocked = false
    let blockReason: string | undefined

    if (response.should_advance && response.score < minScore) {
      advancementBlocked = true
      blockReason = `Score ${response.score} is below required ${minScore} to finish this step`
      response = {
        ...response,
        should_advance: false,
        next_step: total,
        hint:
          response.hint.trim() ||
          'Complete this final objective more fully before wrapping up.',
      }
      return {
        response,
        advancementBlocked,
        blockReason,
        completedStructuredLesson: false,
      }
    }

    const completedStructuredLesson =
      Boolean(response.should_advance) && response.score >= minScore

    response = {
      ...response,
      next_step: total,
      should_advance: false,
      hint: completedStructuredLesson ? '' : response.hint.trim(),
      evaluation:
        completedStructuredLesson
          ? response.evaluation ||
            'Objective for this final step appears satisfied — structured lesson flow complete.'
          : response.evaluation,
    }

    return {
      response,
      advancementBlocked: false,
      completedStructuredLesson,
    }
  }

  let advancementBlocked = false
  let blockReason: string | undefined

  if (response.should_advance && response.score < minScore) {
    advancementBlocked = true
    blockReason = `Score ${response.score} is below required ${minScore} to advance`
    response = {
      ...response,
      should_advance: false,
      next_step: cur,
      hint:
        response.hint.trim() ||
        'Meet the step objective more fully before moving on — see feedback above.',
    }
    return {
      response,
      advancementBlocked,
      blockReason,
      completedStructuredLesson: false,
    }
  }

  if (response.should_advance) {
    response = {
      ...response,
      next_step: Math.min(cur + 1, total),
      hint: '',
    }
    return {
      response,
      advancementBlocked: false,
      completedStructuredLesson: false,
    }
  }

  response = {
    ...response,
    next_step: cur,
    hint: response.hint.trim(),
  }

  return {
    response,
    advancementBlocked: false,
    completedStructuredLesson: false,
  }
}
