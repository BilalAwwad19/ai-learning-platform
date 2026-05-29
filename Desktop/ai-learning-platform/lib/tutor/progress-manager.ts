/**
 * Authoritative DB persistence for user_lesson_progress.
 * Mutate only via lib/tutor/session-engine.ts — DO NOT DUPLICATE LOGIC HERE in routes or UI.
 */
import type { SupabaseClient } from "@supabase/supabase-js"

export type UserLessonProgressRow = {
  id: string
  user_id: string
  lesson_id: string
  current_step: number
  mastery_score: number
  completed: boolean
  updated_at: string
}

type ProgressUpdateInput = {
  userId: string
  lessonId: string
  currentStep: number
  isCorrect: boolean
  maxSteps: number
  masteryThreshold?: number
}

function clampStep(step: number, maxSteps: number): number {
  const safeMax = Math.max(1, Math.floor(maxSteps || 1))
  return Math.min(Math.max(1, Math.floor(step || 1)), safeMax)
}

export async function getProgress(
  supabase: SupabaseClient,
  userId: string,
  lessonId: string
): Promise<UserLessonProgressRow | null> {
  const { data, error } = await supabase
    .from("user_lesson_progress")
    .select("id, user_id, lesson_id, current_step, mastery_score, completed, updated_at")
    .eq("user_id", userId)
    .eq("lesson_id", lessonId)
    .maybeSingle()

  if (error) {
    console.error("[tutor-progress] getProgress failed:", error.message)
    return null
  }

  if (!data) return null
  return data as UserLessonProgressRow
}

export async function markCompleted(
  supabase: SupabaseClient,
  userId: string,
  lessonId: string,
  finalStep: number
): Promise<{ error: Error | null; row: UserLessonProgressRow | null }> {
  const payload = {
    user_id: userId,
    lesson_id: lessonId,
    current_step: Math.max(1, Math.floor(finalStep)),
    completed: true,
    updated_at: new Date().toISOString(),
  }

  const { data, error } = await supabase
    .from("user_lesson_progress")
    .upsert(payload, { onConflict: "user_id,lesson_id" })
    .select("id, user_id, lesson_id, current_step, mastery_score, completed, updated_at")
    .maybeSingle()

  return {
    error: error ? new Error(error.message) : null,
    row: (data as UserLessonProgressRow | null) ?? null,
  }
}

/** Sync navigation position without changing mastery or completion. */
export async function syncCurrentStep(
  supabase: SupabaseClient,
  input: {
    userId: string
    lessonId: string
    currentStep: number
    maxSteps: number
  }
): Promise<{ error: Error | null; row: UserLessonProgressRow | null }> {
  const existing = await getProgress(supabase, input.userId, input.lessonId)
  const nextStep = clampStep(input.currentStep, input.maxSteps)
  const mergedStep = Math.max(existing?.current_step ?? 1, nextStep)

  const payload = {
    user_id: input.userId,
    lesson_id: input.lessonId,
    current_step: existing?.completed === true ? input.maxSteps : mergedStep,
    mastery_score: existing?.mastery_score ?? 0,
    completed: existing?.completed === true,
    updated_at: new Date().toISOString(),
  }

  const { data, error } = await supabase
    .from("user_lesson_progress")
    .upsert(payload, { onConflict: "user_id,lesson_id" })
    .select("id, user_id, lesson_id, current_step, mastery_score, completed, updated_at")
    .maybeSingle()

  return {
    error: error ? new Error(error.message) : null,
    row: (data as UserLessonProgressRow | null) ?? null,
  }
}

export async function updateProgress(
  supabase: SupabaseClient,
  input: ProgressUpdateInput
): Promise<{ error: Error | null; row: UserLessonProgressRow | null }> {
  const existing = await getProgress(supabase, input.userId, input.lessonId)
  const nextStep = clampStep(input.currentStep, input.maxSteps)
  const mergedStep = Math.max(existing?.current_step ?? 1, nextStep)
  const masteryBase = existing?.mastery_score ?? 0
  const masteryIncrease = input.isCorrect ? 10 : 0
  const nextMastery = Math.min(100, masteryBase + masteryIncrease)
  const threshold = Math.max(1, Math.min(100, Math.floor(input.masteryThreshold ?? 70)))
  const completed =
    existing?.completed === true ||
    (mergedStep >= input.maxSteps && nextMastery >= threshold)

  const payload = {
    user_id: input.userId,
    lesson_id: input.lessonId,
    current_step: completed ? input.maxSteps : mergedStep,
    mastery_score: nextMastery,
    completed,
    updated_at: new Date().toISOString(),
  }

  const { data, error } = await supabase
    .from("user_lesson_progress")
    .upsert(payload, { onConflict: "user_id,lesson_id" })
    .select("id, user_id, lesson_id, current_step, mastery_score, completed, updated_at")
    .maybeSingle()

  if (!error && completed) {
    const { error: lessonProgressError } = await supabase
      .from("lesson_progress")
      .upsert(
        {
          user_id: input.userId,
          lesson_id: input.lessonId,
          completed: true,
          completed_at: new Date().toISOString(),
        },
        { onConflict: "user_id,lesson_id" }
      )
    if (lessonProgressError) {
      console.error("[tutor-progress] lesson_progress upsert failed:", lessonProgressError.message)
    }
  }

  return {
    error: error ? new Error(error.message) : null,
    row: (data as UserLessonProgressRow | null) ?? null,
  }
}

