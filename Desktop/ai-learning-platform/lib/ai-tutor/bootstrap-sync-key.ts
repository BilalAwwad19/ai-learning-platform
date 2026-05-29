import type { TutorLastFeedbackPayload, TutorUiBootstrap } from '@/lib/ai-tutor/user-lesson-state'

/** Stable primitive inputs for useMemo — fixed shape every render */
export type TutorBootstrapSyncPrimitives = {
  lessonId: string
  totalSteps: number
  activeStep: number
  furthestStepReached: number
  completedStepsKey: string
  completionStatus: string
  lastFeedbackStep: number
  lastFeedbackScore: number
  lastFeedbackShouldAdvance: boolean
  lastFeedbackDigest: string
}

export function extractTutorBootstrapSyncPrimitives(
  lessonId: string,
  totalSteps: number,
  bootstrap: TutorUiBootstrap
): TutorBootstrapSyncPrimitives {
  const lf = bootstrap.lastFeedback
  return {
    lessonId,
    totalSteps,
    activeStep: bootstrap.activeStep,
    furthestStepReached: bootstrap.furthestStepReached,
    completedStepsKey: bootstrap.completedStepNumbers.join(','),
    completionStatus: bootstrap.completionStatus,
    lastFeedbackStep: lf?.step_number ?? -1,
    lastFeedbackScore: lf?.score ?? -1,
    lastFeedbackShouldAdvance: lf?.should_advance ?? false,
    lastFeedbackDigest: lf?.feedback ?? '',
  }
}

/** Single-string dependency for effects — length-1 deps array only */
export function buildTutorBootstrapSyncKey(p: TutorBootstrapSyncPrimitives): string {
  return [
    p.lessonId,
    String(p.totalSteps),
    String(p.activeStep),
    String(p.furthestStepReached),
    p.completedStepsKey,
    p.completionStatus,
    String(p.lastFeedbackStep),
    String(p.lastFeedbackScore),
    String(p.lastFeedbackShouldAdvance),
    p.lastFeedbackDigest,
  ].join('\x1e')
}
