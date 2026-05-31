/**
 * Display-only mapping of tutor API payloads (not evaluation).
 * SOURCE OF TRUTH for scoring: lib/tutor/session-engine.ts — DO NOT DUPLICATE LOGIC.
 */

export type TutorAnswerStatus = 'correct' | 'partial' | 'wrong'

export function inferTutorStatusFromPayload(result: {
  score: number
  status?: TutorAnswerStatus
}): TutorAnswerStatus {
  if (result.status) return result.status
  if (result.score >= 10) return 'correct'
  if (result.score >= 6) return 'partial'
  return 'wrong'
}
