import type { SupabaseClient } from "@supabase/supabase-js"
import { validateSequentialLessonCompletion } from "@/lib/lesson-sequence"

export async function markLessonComplete(
  supabase: SupabaseClient,
  userId: string,
  lessonId: string
): Promise<{ completed: boolean; error?: string }> {
  const sequence = await validateSequentialLessonCompletion(
    supabase,
    userId,
    lessonId
  )
  if (!sequence.allowed) {
    return { completed: false, error: sequence.error }
  }

  const progress = {
    user_id: userId,
    lesson_id: lessonId,
    completed: true,
    completed_at: new Date().toISOString(),
  }

  const { error: upsertError } = await supabase
    .from("lesson_progress")
    .upsert(progress, {
      onConflict: "user_id,lesson_id",
      ignoreDuplicates: false,
    })

  if (!upsertError || upsertError.code === "23505") {
    return { completed: true }
  }

  const { data: existing, error: existingError } = await supabase
    .from("lesson_progress")
    .select("lesson_id")
    .eq("user_id", userId)
    .eq("lesson_id", lessonId)
    .maybeSingle()

  if (existingError) {
    console.error("[lesson_progress] failed to check existing progress:", {
      userId,
      lessonId,
      code: existingError.code,
      message: existingError.message,
    })
    return { completed: false, error: existingError.message }
  }

  if (existing) {
    const { error: updateError } = await supabase
      .from("lesson_progress")
      .update(progress)
      .eq("user_id", userId)
      .eq("lesson_id", lessonId)

    if (!updateError) return { completed: true }

    console.error("[lesson_progress] failed to update progress:", {
      userId,
      lessonId,
      code: updateError.code,
      message: updateError.message,
    })
    return { completed: false, error: updateError.message }
  }

  const { error: insertError } = await supabase.from("lesson_progress").insert(progress)

  if (insertError) {
    console.error("[lesson_progress] failed to insert progress:", {
      userId,
      lessonId,
      code: insertError.code,
      message: insertError.message,
    })
    return { completed: false, error: insertError.message }
  }

  return { completed: true }
}
