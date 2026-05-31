/**
 * SOURCE OF TRUTH — DO NOT DUPLICATE LOGIC
 * Lesson-level mastery threshold (tutor session / guided practice).
 * Course completion uses separate rules in lib/course-completion.ts.
 */

export const LESSON_MASTERY_PASS_THRESHOLD = 70

export function isLessonMasteryPassing(masteryScore: number): boolean {
  return (
    Number.isFinite(masteryScore) &&
    masteryScore >= LESSON_MASTERY_PASS_THRESHOLD
  )
}

/** @deprecated Use LESSON_MASTERY_PASS_THRESHOLD */
export const LESSON_PASSED_MASTERY_THRESHOLD = LESSON_MASTERY_PASS_THRESHOLD
