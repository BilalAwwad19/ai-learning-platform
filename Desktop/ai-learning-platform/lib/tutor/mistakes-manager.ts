/**
 * Authoritative user_mistakes persistence.
 * trackMistake is invoked from lib/tutor/session-engine.ts on failed evaluations only.
 * DO NOT DUPLICATE LOGIC HERE in routes or UI.
 */
import type { SupabaseClient } from "@supabase/supabase-js"

export type WeakConcept = {
  concept: string
  mistake_count: number
}

export async function trackMistake(
  supabase: SupabaseClient,
  args: {
    userId: string
    lessonId: string
    concept: string
    wrongAnswer: string
  }
): Promise<{ error: Error | null }> {
  const concept = args.concept.trim().toLowerCase()
  if (!concept) return { error: null }

  const { data: existing, error: selectError } = await supabase
    .from("user_mistakes")
    .select("mistake_count")
    .eq("user_id", args.userId)
    .eq("lesson_id", args.lessonId)
    .eq("concept", concept)
    .maybeSingle()

  if (selectError) return { error: new Error(selectError.message) }

  const nextCount =
    typeof existing?.mistake_count === "number" ? existing.mistake_count + 1 : 1

  const { error } = await supabase.from("user_mistakes").upsert(
    {
      user_id: args.userId,
      lesson_id: args.lessonId,
      concept,
      mistake_count: nextCount,
      last_wrong_answer: args.wrongAnswer.trim(),
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id,lesson_id,concept" }
  )

  return { error: error ? new Error(error.message) : null }
}

export async function getWeakConcepts(
  supabase: SupabaseClient,
  userId: string,
  lessonId: string
): Promise<WeakConcept[]> {
  const { data, error } = await supabase
    .from("user_mistakes")
    .select("concept, mistake_count")
    .eq("user_id", userId)
    .eq("lesson_id", lessonId)
    .order("mistake_count", { ascending: false })

  if (error) {
    console.error("[mistakes] getWeakConcepts failed:", error.message)
    return []
  }

  return (data ?? []).map((row) => ({
    concept: String(row.concept),
    mistake_count: Number(row.mistake_count) || 0,
  }))
}

