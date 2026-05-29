/**
 * Shared motion timing for guided lesson step changes (teach ↔ practice).
 * Exit completes, brief pause, then enter — avoids abrupt UI jumps.
 */

export const GUIDED_STEP_ENTER_DELAY_S = 0.2
export const GUIDED_STEP_FADE_DURATION_S = 0.24
export const GUIDED_STEP_EXIT_DURATION_S = 0.18

/** Lock step navigation controls through exit + delay + enter. */
export const GUIDED_STEP_TRANSITION_LOCK_MS = 480

export const guidedStepEase = [0.4, 0, 0.2, 1] as const

export type GuidedStepDirection = 1 | -1

export function getGuidedStepVariants(direction: GuidedStepDirection) {
  const enterY = direction >= 0 ? 10 : -10
  const exitY = direction >= 0 ? -8 : 8

  return {
    initial: { opacity: 0, y: enterY },
    animate: {
      opacity: 1,
      y: 0,
      transition: {
        opacity: {
          duration: GUIDED_STEP_FADE_DURATION_S,
          delay: GUIDED_STEP_ENTER_DELAY_S,
          ease: guidedStepEase,
        },
        y: {
          duration: GUIDED_STEP_FADE_DURATION_S + 0.04,
          delay: GUIDED_STEP_ENTER_DELAY_S,
          ease: guidedStepEase,
        },
      },
    },
    exit: {
      opacity: 0,
      y: exitY,
      transition: {
        opacity: { duration: GUIDED_STEP_EXIT_DURATION_S, ease: guidedStepEase },
        y: { duration: GUIDED_STEP_EXIT_DURATION_S + 0.02, ease: guidedStepEase },
      },
    },
  }
}

export const guidedPracticeLayerTransition = {
  opacity: {
    duration: GUIDED_STEP_FADE_DURATION_S,
    delay: GUIDED_STEP_ENTER_DELAY_S,
    ease: guidedStepEase,
  },
  y: {
    duration: GUIDED_STEP_FADE_DURATION_S,
    delay: GUIDED_STEP_ENTER_DELAY_S,
    ease: guidedStepEase,
  },
}
