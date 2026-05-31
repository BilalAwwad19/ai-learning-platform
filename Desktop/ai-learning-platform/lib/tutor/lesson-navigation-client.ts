/**
 * Client helpers for linear lesson-to-lesson navigation (flush session, resume flow).
 * Lesson pass rules: lib/tutor/mastery-constants.ts — DO NOT DUPLICATE LOGIC.
 */
import type { GuidedFlowStep } from '@/lib/lesson-guided-flow'
import {
  isLessonMasteryPassing,
  LESSON_MASTERY_PASS_THRESHOLD,
  LESSON_PASSED_MASTERY_THRESHOLD,
} from '@/lib/tutor/mastery-constants'
import {
  readClientSessionSnapshot,
  writeClientSessionSnapshot,
  type PersistedTutorProgress,
  type TutorClientSessionSnapshot,
} from '@/lib/tutor/tutor-session-client-state'

export { LESSON_MASTERY_PASS_THRESHOLD, LESSON_PASSED_MASTERY_THRESHOLD }

export const GUIDED_FLOW_INDEX_KEY_PREFIX = 'guided-flow-index:v1:'

export function guidedFlowIndexStorageKey(lessonId: string): string {
  return `${GUIDED_FLOW_INDEX_KEY_PREFIX}${lessonId}`
}

export function saveGuidedFlowPosition(lessonId: string, flowIndex: number): void {
  if (typeof window === 'undefined') return
  try {
    window.sessionStorage.setItem(
      guidedFlowIndexStorageKey(lessonId),
      String(Math.max(0, Math.floor(flowIndex)))
    )
  } catch {
    /* ignore quota */
  }
}

export function readGuidedFlowPosition(lessonId: string): number | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.sessionStorage.getItem(guidedFlowIndexStorageKey(lessonId))
    if (raw === null) return null
    const n = Number.parseInt(raw, 10)
    return Number.isFinite(n) ? Math.max(0, n) : null
  } catch {
    return null
  }
}

export function deriveTutorProgressStep(
  flowIndex: number,
  flowSteps: GuidedFlowStep[],
  tutorTotalSteps: number
): number {
  const safeTutorMax = Math.max(1, tutorTotalSteps)
  const step = flowSteps[flowIndex]
  if (step?.kind === 'practice' && step.tutorStep) {
    return Math.min(safeTutorMax, Math.max(1, step.tutorStep.stepNumber))
  }

  const practiceStart = flowSteps.findIndex((s) => s.kind === 'practice')
  const teachSpan = practiceStart >= 0 ? practiceStart : flowSteps.length
  if (teachSpan > 0 && flowIndex < teachSpan) {
    return Math.max(
      1,
      Math.min(
        safeTutorMax,
        Math.ceil(((flowIndex + 1) / teachSpan) * safeTutorMax)
      )
    )
  }

  return safeTutorMax
}

export async function fetchLessonSessionProgress(
  lessonId: string,
  maxSteps: number
): Promise<PersistedTutorProgress | null> {
  const res = await fetch(
    `/api/tutor/session?lessonId=${encodeURIComponent(lessonId)}&maxSteps=${maxSteps}`,
    { method: 'GET', cache: 'no-store' }
  )
  if (!res.ok) return null
  const payload = (await res.json()) as {
    progress?: PersistedTutorProgress | null
    session?: {
      currentStep: number
      masteryScore: number
      completed: boolean
    }
  }
  if (payload.progress) return payload.progress
  if (payload.session) {
    return {
      current_step: payload.session.currentStep,
      mastery_score: payload.session.masteryScore,
      completed: payload.session.completed,
    }
  }
  return null
}

export async function syncTutorProgressStep(
  lessonId: string,
  currentStep: number,
  maxSteps: number
): Promise<void> {
  const res = await fetch('/api/tutor/session', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      lessonId,
      currentStep,
      maxSteps: Math.max(1, maxSteps),
    }),
  })
  if (!res.ok) {
    const payload = (await res.json().catch(() => ({}))) as { message?: string }
    throw new Error(payload.message ?? `Failed to save session (HTTP ${res.status})`)
  }
}

export async function flushLessonSessionBeforeNavigate(args: {
  lessonId: string
  flowIndex: number
  flowSteps: GuidedFlowStep[]
  tutorTotalSteps: number
  clientSnapshot?: TutorClientSessionSnapshot | null
}): Promise<void> {
  saveGuidedFlowPosition(args.lessonId, args.flowIndex)

  const snapshot =
    args.clientSnapshot ?? readClientSessionSnapshot(args.lessonId)
  if (snapshot) {
    writeClientSessionSnapshot(snapshot)
  }

  const currentStep = deriveTutorProgressStep(
    args.flowIndex,
    args.flowSteps,
    args.tutorTotalSteps
  )
  await syncTutorProgressStep(args.lessonId, currentStep, args.tutorTotalSteps)
}

export function isLessonPassed(args: {
  lessonCompleted: boolean
  masteryScore: number
  tutorProgressCompleted: boolean
  reachedSummary: boolean
}): boolean {
  if (args.lessonCompleted || args.tutorProgressCompleted) return true
  if (isLessonMasteryPassing(args.masteryScore)) return true
  if (args.reachedSummary && isLessonMasteryPassing(args.masteryScore)) {
    return true
  }
  return false
}

export function prefetchLessonRoute(href: string): void {
  if (typeof window === 'undefined' || !href) return
  try {
    const link = document.createElement('link')
    link.rel = 'prefetch'
    link.href = href
    document.head.appendChild(link)
  } catch {
    /* ignore */
  }
}
