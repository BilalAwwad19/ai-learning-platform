/**
 * Structured AI Tutor Engine (Coursiv-style progression layer).
 *
 * Not wired to HTTP or Supabase yet — integrate via {@link runStructuredTutorTurn}.
 */

export type {
  TutorLessonPlan,
  TutorLessonPlanStep,
  TutorProgressSnapshot,
  TutorInteractionTurn,
} from '@/lib/ai-tutor/types'

export {
  tutorStructuredResponseSchema,
  parseTutorStructuredResponse,
  safeParseTutorStructuredResponse,
  extractJsonObject,
  type TutorStructuredResponse,
} from '@/lib/ai-tutor/response-schema'

export {
  validateLessonPlan,
  getStepDefinition,
  getTotalSteps,
  isTerminalStep,
  assertActiveStep,
  applyProgressionGates,
  DEFAULT_MIN_SCORE_TO_ADVANCE,
  LessonEngineError,
  type ProgressionContext,
  type ProgressionResult,
} from '@/lib/ai-tutor/lesson-engine'

export {
  buildTutorPrompts,
  type TutorPromptBuildInput,
  type TutorPromptPair,
} from '@/lib/ai-tutor/prompt-builder'

export {
  runStructuredTutorTurn,
  AiControllerError,
  type TutorModelCompleter,
  type TutorChatMessage,
  type TutorTurnInput,
  type TutorTurnOutput,
} from '@/lib/ai-tutor/ai-controller'
