import { applyProgressionGates } from '@/lib/ai-tutor/lesson-engine'
import type { TutorLessonPlan } from '@/lib/ai-tutor/types'
import type { TutorStructuredResponse } from '@/lib/ai-tutor/response-schema'

export type MockEvaluationReason = 'openai_not_configured' | 'openai_failed'

function gateMockOutput(
  lessonPlan: TutorLessonPlan,
  stepNumber: number,
  modelOutput: TutorStructuredResponse
) {
  const gated = applyProgressionGates({
    lessonPlan,
    currentStepNumber: stepNumber,
    modelOutput,
    minScoreToAdvance: 50,
  })
  return {
    response: gated.response,
    advancementBlocked: gated.advancementBlocked,
    blockReason: gated.blockReason,
    completedStructuredLesson: gated.completedStructuredLesson ?? false,
  }
}

/**
 * Deterministic evaluation when OpenAI is missing or the model turn fails.
 * Keeps the guided-practice UI flow working (feedback panel, persistence).
 */
export function buildMockEvaluationTurn(args: {
  lessonPlan: TutorLessonPlan
  stepNumber: number
  userInput: string
  reason: MockEvaluationReason
  errorDetail?: string
}): {
  response: TutorStructuredResponse
  advancementBlocked: boolean
  completedStructuredLesson: boolean
  blockReason?: string
  evaluationSource: 'mock_not_configured' | 'mock_fallback'
} {
  const preview =
    args.userInput.length > 120
      ? `${args.userInput.slice(0, 120)}…`
      : args.userInput

  let feedback: string
  let evaluation: string
  let score: number
  let evaluationSource: 'mock_not_configured' | 'mock_fallback'

  if (args.reason === 'openai_not_configured') {
    evaluationSource = 'mock_not_configured'
    feedback =
      'Mock feedback: AI is not configured yet. Set OPENAI_API_KEY on the server for live evaluation.'
    evaluation =
      'AI tutor is not configured. Your answer was saved. Configure OPENAI_API_KEY to enable OpenAI scoring.'
    score = 55
  } else {
    evaluationSource = 'mock_fallback'
    const detail = args.errorDetail?.trim() || 'Unknown error'
    feedback = `Mock feedback: AI evaluation could not run (${detail}). Your answer was saved — try again after fixing the server configuration.`
    evaluation = detail
    score = 50
  }

  const modelOutput: TutorStructuredResponse = {
    feedback: `${feedback}\n\n(Your submission preview: "${preview}")`,
    evaluation,
    score,
    next_step: args.stepNumber,
    should_advance: false,
    hint: 'Review the step material, refine your answer, and submit again.',
  }

  const gated = gateMockOutput(args.lessonPlan, args.stepNumber, modelOutput)
  return { ...gated, evaluationSource }
}

/**
 * When OpenAI or parsing fails: safe structured payload so the LMS flow continues.
 * Never advances the learner; persistence layers still record the attempt + fallback reply.
 */
export function buildFallbackStructuredTurn(args: {
  lessonPlan: TutorLessonPlan
  stepNumber: number
  userInput?: string
  errorDetail?: string
}): ReturnType<typeof buildMockEvaluationTurn> {
  return buildMockEvaluationTurn({
    lessonPlan: args.lessonPlan,
    stepNumber: args.stepNumber,
    userInput: args.userInput ?? '',
    reason: 'openai_failed',
    errorDetail: args.errorDetail,
  })
}
