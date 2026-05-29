import type {
  TutorInteractionTurn,
  TutorLessonPlan,
  TutorProgressSnapshot,
} from '@/lib/ai-tutor/types'
import {
  assertActiveStep,
  applyProgressionGates,
  LessonEngineError,
} from '@/lib/ai-tutor/lesson-engine'
import { buildTutorPrompts } from '@/lib/ai-tutor/prompt-builder'
import {
  extractJsonObject,
  parseTutorStructuredResponse,
  type TutorStructuredResponse,
} from '@/lib/ai-tutor/response-schema'

export class AiControllerError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'AiControllerError'
  }
}

/**
 * Injectable completion handler — swap for OpenAI / other providers when wiring `/api/ai/tutor`.
 * Must return raw model text containing the JSON object expected by {@link parseTutorStructuredResponse}.
 */
export type TutorModelCompleter = (messages: TutorChatMessage[]) => Promise<string>

export interface TutorChatMessage {
  role: 'system' | 'user'
  content: string
}

export interface TutorTurnInput {
  userId: string
  lessonId: string
  stepNumber: number
  userInput: string
  /** Structured lesson definition supplied by future integration layer */
  lessonPlan: TutorLessonPlan
  lessonContentExcerpt?: string
  progress?: TutorProgressSnapshot | null
  previousInteractions?: TutorInteractionTurn[] | null
  /** Override minimum score gate */
  minScoreToAdvance?: number
}

export interface TutorTurnOutput {
  /** Post-gates structured payload returned to API/UI layers */
  response: TutorStructuredResponse
  advancementBlocked: boolean
  blockReason?: string
  /** Final-step mastery — lesson structured flow finished */
  completedStructuredLesson: boolean
  /** Prompts used for observability / replay (omit from logs if sensitive) */
  debug?: {
    systemPrompt: string
    userPrompt: string
    rawModelText?: string
  }
}

function ensureLessonAlignment(input: TutorTurnInput): void {
  if (input.lessonPlan.lessonId !== input.lessonId) {
    throw new AiControllerError(
      `lessonPlan.lessonId (${input.lessonPlan.lessonId}) does not match lessonId (${input.lessonId})`
    )
  }
}

/**
 * Orchestrates one structured tutoring turn: prompts → model → parse → lesson-engine gates.
 * Does not persist history or hit Supabase — callers integrate storage separately.
 */
export async function runStructuredTutorTurn(
  input: TutorTurnInput,
  completeModel: TutorModelCompleter,
  options?: { includeDebugPrompts?: boolean }
): Promise<TutorTurnOutput> {
  ensureLessonAlignment(input)

  if (!input.userId?.trim()) {
    throw new AiControllerError('userId is required')
  }

  const trimmed = input.userInput?.trim()
  if (!trimmed) {
    throw new AiControllerError('userInput is required')
  }

  assertActiveStep(input.lessonPlan, input.stepNumber)

  const plan: TutorLessonPlan = {
    ...input.lessonPlan,
    lessonContentExcerpt:
      input.lessonContentExcerpt ?? input.lessonPlan.lessonContentExcerpt,
  }

  const { system, user } = buildTutorPrompts({
    lessonPlan: plan,
    stepNumber: input.stepNumber,
    userInput: trimmed,
    progress: input.progress,
    previousInteractions: input.previousInteractions,
  })

  const messages: TutorChatMessage[] = [
    { role: 'system', content: system },
    { role: 'user', content: user },
  ]

  let rawText: string
  try {
    rawText = await completeModel(messages)
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    throw new AiControllerError(`Model completion failed: ${msg}`)
  }

  let parsed: TutorStructuredResponse
  try {
    const json = extractJsonObject(rawText)
    parsed = parseTutorStructuredResponse(json)
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    throw new AiControllerError(`Failed to parse structured tutor JSON: ${msg}`)
  }

  const gated = applyProgressionGates({
    lessonPlan: plan,
    currentStepNumber: input.stepNumber,
    modelOutput: parsed,
    minScoreToAdvance: input.minScoreToAdvance,
  })

  return {
    response: gated.response,
    advancementBlocked: gated.advancementBlocked,
    blockReason: gated.blockReason,
    completedStructuredLesson: gated.completedStructuredLesson ?? false,
    debug:
      options?.includeDebugPrompts === true
        ? { systemPrompt: system, userPrompt: user, rawModelText: rawText }
        : undefined,
  }
}

export { LessonEngineError }
