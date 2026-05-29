import type { SupabaseClient } from '@supabase/supabase-js'
import type { ChatMessage } from '@/lib/types'
import {
  computeCompletedStepsFromHistory,
  computeTutorCursorFromHistory,
  type StructuredTutorAssistantPayload,
  STRUCTURED_TUTOR_MESSAGE_KIND,
} from '@/lib/ai-tutor/tutor-api-server'

export type TutorCompletionStatus = 'in_progress' | 'completed'

/** Shape used to restore the feedback panel from `chat_history` (not stored in `user_lesson_state`). */
export type TutorLastFeedbackPayload = {
  feedback: string
  evaluation: string
  score: number
  hint: string
  next_step: string
  should_advance: boolean
  step_number: number
}

export type UserLessonStateRow = {
  user_id: string
  lesson_id: string
  current_step: number
  last_score: number | null
  completion_status: TutorCompletionStatus
  updated_at: string
}

export type TutorUiBootstrap = {
  /** Step to show when the practice view opens (resume); navigation is never blocked. */
  activeStep: number
  /** Furthest step reached via tutor submissions (visual progress / analytics). */
  furthestStepReached: number
  /** Steps with a passing structured evaluation (visual checkmarks). */
  completedStepNumbers: number[]
  completionStatus: TutorCompletionStatus
  /** Parsed from latest structured tutor row in `chat_history` — not from `user_lesson_state`. */
  lastFeedback: TutorLastFeedbackPayload | null
}

function clampStep(n: number, totalSteps: number): number {
  if (!Number.isFinite(n) || totalSteps < 1) return 1
  return Math.min(Math.max(1, Math.floor(n)), totalSteps)
}

function parseLastStructuredAssistant(
  messages: ChatMessage[]
): StructuredTutorAssistantPayload | null {
  for (let i = messages.length - 1; i >= 0; i--) {
    const m = messages[i]
    if (m.role !== 'assistant') continue
    try {
      const p = JSON.parse(m.content) as Partial<StructuredTutorAssistantPayload>
      if (
        p.kind === STRUCTURED_TUTOR_MESSAGE_KIND &&
        typeof p.step_before === 'number' &&
        typeof p.cursor_after === 'number'
      ) {
        return p as StructuredTutorAssistantPayload
      }
    } catch {
      /* ignore */
    }
  }
  return null
}

/** Rebuild feedback panel state from persisted structured assistant JSON in `chat_history`. */
export function restoredTutorFeedbackFromChat(
  messages: ChatMessage[]
): TutorLastFeedbackPayload | null {
  const last = parseLastStructuredAssistant(messages)
  if (!last) return null
  return {
    feedback: last.feedback ?? '',
    evaluation: last.evaluation ?? '',
    score: last.score_1_10 ?? 1,
    hint: last.hint ?? '',
    next_step: last.next_step_label ?? '',
    should_advance: Boolean(last.should_advance),
    step_number: last.step_before,
  }
}

/** When no DB row exists, infer step/completion from structured chat (migration / cold start). */
export function inferTutorStateFromChatHistory(
  messages: ChatMessage[],
  totalSteps: number
): Pick<UserLessonStateRow, 'current_step' | 'completion_status'> {
  const last = parseLastStructuredAssistant(messages)
  if (!last) {
    return {
      current_step: 1,
      completion_status: 'in_progress',
    }
  }

  if (last.completed_structured_lesson) {
    return {
      current_step: totalSteps,
      completion_status: 'completed',
    }
  }

  const nextStep = last.should_advance
    ? Math.min(totalSteps, last.step_before + 1)
    : last.step_before

  return {
    current_step: clampStep(nextStep, totalSteps),
    completion_status: 'in_progress',
  }
}

export async function fetchUserLessonState(
  supabase: SupabaseClient,
  userId: string,
  lessonId: string
): Promise<UserLessonStateRow | null> {
  const { data, error } = await supabase
    .from('user_lesson_state')
    .select(
      'user_id, lesson_id, current_step, last_score, completion_status, updated_at'
    )
    .eq('user_id', userId)
    .eq('lesson_id', lessonId)
    .maybeSingle()

  if (error) {
    console.error('[user_lesson_state] select failed:', error.message)
    return null
  }

  if (!data) return null

  const row = data as Record<string, unknown>
  const status =
    row.completion_status === 'completed' ? 'completed' : 'in_progress'

  return {
    user_id: String(row.user_id),
    lesson_id: String(row.lesson_id),
    current_step: Math.max(1, Math.floor(Number(row.current_step) || 1)),
    last_score:
      row.last_score == null ? null : Math.min(10, Math.max(1, Number(row.last_score))),
    completion_status: status,
    updated_at: String(row.updated_at ?? ''),
  }
}

/**
 * Ensure a row exists: prefer DB row; otherwise infer from chat and insert.
 */
export async function seedUserLessonStateIfMissing(
  supabase: SupabaseClient,
  userId: string,
  lessonId: string,
  totalSteps: number,
  messages: ChatMessage[]
): Promise<UserLessonStateRow | null> {
  const existing = await fetchUserLessonState(supabase, userId, lessonId)
  if (existing) return existing

  const inferred = inferTutorStateFromChatHistory(messages, totalSteps)
  const cursorHist = computeTutorCursorFromHistory(messages)
  const repairedCurrent = clampStep(
    Math.max(inferred.current_step, cursorHist),
    totalSteps
  )

  const restored = restoredTutorFeedbackFromChat(messages)

  const row = {
    user_id: userId,
    lesson_id: lessonId,
    current_step: repairedCurrent,
    last_score: restored?.score ?? null,
    completion_status: inferred.completion_status,
    updated_at: new Date().toISOString(),
  }

  const { error } = await supabase.from('user_lesson_state').upsert(row, {
    onConflict: 'user_id,lesson_id',
  })

  if (error) {
    console.error('[user_lesson_state] seed upsert failed:', error.message)
    return null
  }

  return fetchUserLessonState(supabase, userId, lessonId)
}

export function buildTutorUiBootstrap(
  row: UserLessonStateRow | null,
  messages: ChatMessage[],
  totalSteps: number
): TutorUiBootstrap {
  if (totalSteps < 1) {
    return {
      activeStep: 1,
      furthestStepReached: 1,
      completedStepNumbers: [],
      completionStatus: 'in_progress',
      lastFeedback: restoredTutorFeedbackFromChat(messages),
    }
  }

  const safeTotal = Math.max(1, totalSteps)
  const cursorHist = Math.min(
    Math.max(1, computeTutorCursorFromHistory(messages)),
    safeTotal
  )
  const completedStepNumbers = computeCompletedStepsFromHistory(messages)
  const lastFeedback = restoredTutorFeedbackFromChat(messages)

  if (!row) {
    const inferred = inferTutorStateFromChatHistory(messages, safeTotal)
    const activeStep = clampStep(inferred.current_step, safeTotal)
    return {
      activeStep,
      furthestStepReached: Math.max(cursorHist, activeStep),
      completedStepNumbers,
      completionStatus: inferred.completion_status,
      lastFeedback,
    }
  }

  if (row.completion_status === 'completed') {
    return {
      activeStep: safeTotal,
      furthestStepReached: safeTotal,
      completedStepNumbers:
        completedStepNumbers.length > 0
          ? completedStepNumbers
          : Array.from({ length: safeTotal }, (_, i) => i + 1),
      completionStatus: 'completed',
      lastFeedback,
    }
  }

  const activeStep = clampStep(row.current_step, safeTotal)

  return {
    activeStep,
    furthestStepReached: Math.max(cursorHist, activeStep),
    completedStepNumbers,
    completionStatus: 'in_progress',
    lastFeedback,
  }
}

export async function upsertUserLessonStateAfterTurn(args: {
  supabase: SupabaseClient
  userId: string
  lessonId: string
  totalSteps: number
  /** Step the learner just submitted */
  submittedStep: number
  shouldAdvance: boolean
  completedStructuredLesson: boolean
  scoreOneToTen: number
}): Promise<{ error: Error | null }> {
  const {
    supabase,
    userId,
    lessonId,
    totalSteps,
    submittedStep,
    shouldAdvance,
    completedStructuredLesson,
    scoreOneToTen,
  } = args

  let completion: TutorCompletionStatus = 'in_progress'
  let nextCurrent = submittedStep

  if (completedStructuredLesson) {
    completion = 'completed'
    nextCurrent = totalSteps
  } else if (shouldAdvance) {
    nextCurrent = Math.min(totalSteps, submittedStep + 1)
  } else {
    nextCurrent = submittedStep
  }

  const existing = await fetchUserLessonState(supabase, userId, lessonId)
  const mergedCurrent = Math.max(
    existing?.current_step ?? 1,
    clampStep(nextCurrent, totalSteps)
  )

  const payload = {
    user_id: userId,
    lesson_id: lessonId,
    current_step: mergedCurrent,
    last_score: Math.min(10, Math.max(1, Math.round(scoreOneToTen))),
    completion_status: completion,
    updated_at: new Date().toISOString(),
  }

  const { error } = await supabase.from('user_lesson_state').upsert(payload, {
    onConflict: 'user_id,lesson_id',
  })

  return { error: error ? new Error(error.message) : null }
}

/**
 * Ensure a lesson_progress row exists for engagement tracking without clearing completion.
 */
export async function touchLessonProgressInProgress(
  supabase: SupabaseClient,
  userId: string,
  lessonId: string
): Promise<void> {
  const { data: existing, error: selErr } = await supabase
    .from('lesson_progress')
    .select('lesson_id, completed')
    .eq('user_id', userId)
    .eq('lesson_id', lessonId)
    .maybeSingle()

  if (selErr) {
    console.error('[lesson_progress] touch select:', selErr.message)
    return
  }

  if (existing?.completed) return

  if (existing && !existing.completed) return

  const { error } = await supabase.from('lesson_progress').insert({
    user_id: userId,
    lesson_id: lessonId,
    completed: false,
    completed_at: null,
  })

  if (error && error.code !== '23505') {
    console.error('[lesson_progress] touch insert:', error.message)
  }
}
