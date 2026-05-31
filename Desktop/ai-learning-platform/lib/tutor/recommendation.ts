/**
 * SOURCE OF TRUTH — DO NOT DUPLICATE LOGIC
 * Post-lesson recommendation (server-only).
 */
import "server-only"

import { createClient } from "@/lib/supabase/server"
import { LESSON_MASTERY_PASS_THRESHOLD } from "@/lib/tutor/mastery-constants"

export type NextLessonRecommendation = {
  mode: "next" | "review" | "none"
  lessonId: string | null
  reason: string
}

export async function getNextRecommendedLesson(
  userId: string,
  lessonId: string
): Promise<NextLessonRecommendation> {
  const supabase = await createClient()

  const { data: progressRow } = await supabase
    .from("user_lesson_progress")
    .select("mastery_score, completed")
    .eq("user_id", userId)
    .eq("lesson_id", lessonId)
    .maybeSingle()

  const masteryScore =
    typeof progressRow?.mastery_score === "number" ? progressRow.mastery_score : 0
  const completed = progressRow?.completed === true
  const struggled = masteryScore < LESSON_MASTERY_PASS_THRESHOLD

  if (!completed || struggled) {
    return {
      mode: "review",
      lessonId,
      reason: struggled
        ? `Mastery is below ${LESSON_MASTERY_PASS_THRESHOLD}%. Review this lesson first.`
        : "Complete this lesson before moving on.",
    }
  }

  const { data: currentLesson } = await supabase
    .from("lessons")
    .select("module_id, order_index")
    .eq("id", lessonId)
    .maybeSingle()

  if (!currentLesson) {
    return {
      mode: "none",
      lessonId: null,
      reason: "Current lesson context not found.",
    }
  }

  const currentOrder =
    typeof currentLesson.order_index === "number" ? currentLesson.order_index : 0

  const { data: nextLesson } = await supabase
    .from("lessons")
    .select("id")
    .eq("module_id", currentLesson.module_id)
    .eq("order_index", currentOrder + 1)
    .maybeSingle()

  if (!nextLesson?.id) {
    return {
      mode: "none",
      lessonId: null,
      reason: "No next lesson in this module.",
    }
  }

  return {
    mode: "next",
    lessonId: String(nextLesson.id),
    reason: "Mastery is strong. Continue to the next lesson.",
  }
}

