/**
 * Client-side tutor UI snapshot (drafts, per-step feedback cache, engagement).
 * Authoritative progress (current_step, mastery, completed) comes from GET /api/tutor/session.
 * DO NOT DUPLICATE LOGIC HERE — no evaluation, difficulty, or progress calculations.
 */

export type SessionDifficulty = "basic" | "intermediate" | "advanced"

export type TutorStepFeedbackSnapshot = {
  feedback: string
  evaluation: string
  score: number
  current_step: number
  next_step: number
  next_step_label: string
  should_advance: boolean
  hint: string
  evaluation_source: "openai" | "rule"
}

export type TutorAnswerHistoryEntry = {
  stepNumber: number
  stepTitle: string
  answer: string
  feedback: string
  status: "correct" | "partial" | "wrong"
  timestamp: number
}

export const TUTOR_CLIENT_SESSION_VERSION = 1 as const

export type TutorClientSessionSnapshot = {
  version: typeof TUTOR_CLIENT_SESSION_VERSION
  lessonId: string
  updatedAt: number
  stepDrafts: Record<number, string>
  stepFeedback: Record<number, TutorStepFeedbackSnapshot>
  attemptCountByStep: Record<number, number>
  sessionDifficulty: SessionDifficulty
  streakCount: number
  xpPoints: number
  answerHistory: TutorAnswerHistoryEntry[]
  furthestStepReached: number
}

export type PersistedTutorProgress = {
  current_step: number
  mastery_score: number
  completed: boolean
}

export type ReconciledTutorSessionView = {
  currentStep: number
  furthestStepReached: number
  flowComplete: boolean
  masteryScore: number
  sessionDifficulty: SessionDifficulty
  stepDrafts: Record<number, string>
  stepFeedback: Record<number, TutorStepFeedbackSnapshot>
  attemptCountByStep: Record<number, number>
  streakCount: number
  xpPoints: number
  answerHistory: TutorAnswerHistoryEntry[]
  completedStepNumbers: number[]
}

function clampStep(n: number, total: number): number {
  if (!Number.isFinite(n) || total < 1) return 1
  return Math.min(Math.max(1, Math.floor(n)), total)
}

function isSessionDifficulty(value: unknown): value is SessionDifficulty {
  return value === "basic" || value === "intermediate" || value === "advanced"
}

export function tutorClientSessionStorageKey(lessonId: string): string {
  return `tutor-client-session:v${TUTOR_CLIENT_SESSION_VERSION}:${lessonId}`
}

export function emptyClientSnapshot(lessonId: string): TutorClientSessionSnapshot {
  return {
    version: TUTOR_CLIENT_SESSION_VERSION,
    lessonId,
    updatedAt: Date.now(),
    stepDrafts: {},
    stepFeedback: {},
    attemptCountByStep: {},
    sessionDifficulty: "basic",
    streakCount: 0,
    xpPoints: 0,
    answerHistory: [],
    furthestStepReached: 1,
  }
}

export function readClientSessionSnapshot(
  lessonId: string
): TutorClientSessionSnapshot | null {
  if (typeof window === "undefined") return null
  try {
    const raw = window.sessionStorage.getItem(tutorClientSessionStorageKey(lessonId))
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<TutorClientSessionSnapshot>
    if (
      parsed.version !== TUTOR_CLIENT_SESSION_VERSION ||
      parsed.lessonId !== lessonId ||
      typeof parsed.updatedAt !== "number"
    ) {
      return null
    }
    return {
      version: TUTOR_CLIENT_SESSION_VERSION,
      lessonId,
      updatedAt: parsed.updatedAt,
      stepDrafts:
        parsed.stepDrafts && typeof parsed.stepDrafts === "object"
          ? parsed.stepDrafts
          : {},
      stepFeedback:
        parsed.stepFeedback && typeof parsed.stepFeedback === "object"
          ? parsed.stepFeedback
          : {},
      attemptCountByStep:
        parsed.attemptCountByStep && typeof parsed.attemptCountByStep === "object"
          ? parsed.attemptCountByStep
          : {},
      sessionDifficulty: isSessionDifficulty(parsed.sessionDifficulty)
        ? parsed.sessionDifficulty
        : "basic",
      streakCount:
        typeof parsed.streakCount === "number" ? Math.max(0, parsed.streakCount) : 0,
      xpPoints: typeof parsed.xpPoints === "number" ? Math.max(0, parsed.xpPoints) : 0,
      answerHistory: Array.isArray(parsed.answerHistory) ? parsed.answerHistory : [],
      furthestStepReached:
        typeof parsed.furthestStepReached === "number"
          ? Math.max(1, parsed.furthestStepReached)
          : 1,
    }
  } catch {
    return null
  }
}

export function writeClientSessionSnapshot(snapshot: TutorClientSessionSnapshot): void {
  if (typeof window === "undefined") return
  try {
    window.sessionStorage.setItem(
      tutorClientSessionStorageKey(snapshot.lessonId),
      JSON.stringify({ ...snapshot, updatedAt: Date.now() })
    )
  } catch (error) {
    console.error("[tutor-session] client snapshot write failed", error)
  }
}

export function reconcileTutorSessionView(args: {
  lessonId: string
  totalSteps: number
  bootstrap: {
    activeStep: number
    furthestStepReached: number
    completedStepNumbers: number[]
    completionStatus: "in_progress" | "completed"
    lastFeedback: {
      step_number: number
      feedback: string
      evaluation: string
      score: number
      hint: string
      next_step: string
      should_advance: boolean
    } | null
  }
  serverProgress: PersistedTutorProgress | null
  clientSnapshot: TutorClientSessionSnapshot | null
}): ReconciledTutorSessionView {
  const totalSteps = Math.max(1, args.totalSteps)
  const client =
    args.clientSnapshot?.lessonId === args.lessonId
      ? args.clientSnapshot
      : emptyClientSnapshot(args.lessonId)

  const dbStep = args.serverProgress
    ? clampStep(args.serverProgress.current_step, totalSteps)
    : null
  const bootStep = clampStep(args.bootstrap.activeStep, totalSteps)
  const authoritativeStep = dbStep ?? bootStep

  const dbCompleted = args.serverProgress?.completed === true
  const bootCompleted = args.bootstrap.completionStatus === "completed"
  const flowComplete = dbCompleted || bootCompleted

  const currentStep = flowComplete ? totalSteps : authoritativeStep
  const masteryScore = args.serverProgress?.mastery_score ?? 0

  const furthestStepReached = Math.min(
    totalSteps,
    Math.max(
      args.bootstrap.furthestStepReached,
      client.furthestStepReached,
      authoritativeStep,
      flowComplete ? totalSteps : 1
    )
  )

  const stepFeedback: Record<number, TutorStepFeedbackSnapshot> = {
    ...client.stepFeedback,
  }

  if (args.bootstrap.lastFeedback) {
    const lf = args.bootstrap.lastFeedback
    const parsedNext =
      Number.parseInt(String(lf.next_step).match(/\d+/)?.[0] ?? "", 10) ||
      lf.step_number
    stepFeedback[lf.step_number] = {
      feedback: lf.feedback,
      evaluation: lf.evaluation,
      score: lf.score,
      current_step: lf.step_number,
      next_step: parsedNext,
      next_step_label: lf.next_step,
      should_advance: lf.should_advance,
      hint: lf.hint,
      evaluation_source: "rule",
    }
  }

  return {
    currentStep,
    furthestStepReached,
    flowComplete,
    masteryScore,
    sessionDifficulty: client.sessionDifficulty,
    stepDrafts: { ...client.stepDrafts },
    stepFeedback,
    attemptCountByStep: { ...client.attemptCountByStep },
    streakCount: client.streakCount,
    xpPoints: client.xpPoints,
    answerHistory: [...client.answerHistory],
    completedStepNumbers: [...args.bootstrap.completedStepNumbers],
  }
}
