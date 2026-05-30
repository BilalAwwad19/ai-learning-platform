/**
 * Shared motion timing for guided lesson UI (150–300ms fade + subtle lift).
 * Used by teach steps, practice layer, tutor panels, and completion states.
 */

/** Pause between exit and enter (ms) — keeps transitions readable without feeling sluggish. */
export const GUIDED_STEP_ENTER_DELAY_S = 0.16

/** Primary fade duration (ms band: 150–300). */
export const GUIDED_STEP_FADE_DURATION_S = 0.26

export const GUIDED_STEP_EXIT_DURATION_S = 0.22

/** Subtle upward motion on enter (px). */
export const GUIDED_STEP_ENTER_OFFSET_Y = 6

export const GUIDED_STEP_EXIT_OFFSET_Y = 4

/** Lock step navigation controls through exit + delay + enter. */
export const GUIDED_STEP_TRANSITION_LOCK_MS = Math.round(
  (GUIDED_STEP_EXIT_DURATION_S +
    GUIDED_STEP_ENTER_DELAY_S +
    GUIDED_STEP_FADE_DURATION_S) *
    1000
)

export const GUIDED_STEP_CONTENT_MIN_HEIGHT = "min(52vh, 30rem)"

export const guidedStepEase = [0.4, 0, 0.2, 1] as const

export type GuidedStepDirection = 1 | -1

function reducedMotionActive(): boolean {
  if (typeof window === "undefined") return false
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches
}

export function getGuidedStepVariants(direction: GuidedStepDirection) {
  if (reducedMotionActive()) {
    return {
      initial: { opacity: 0 },
      animate: { opacity: 1, transition: { duration: 0.12 } },
      exit: { opacity: 0, transition: { duration: 0.1 } },
    }
  }

  const enterY =
    direction >= 0 ? GUIDED_STEP_ENTER_OFFSET_Y : -GUIDED_STEP_ENTER_OFFSET_Y
  const exitY =
    direction >= 0 ? -GUIDED_STEP_EXIT_OFFSET_Y : GUIDED_STEP_EXIT_OFFSET_Y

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
          duration: GUIDED_STEP_FADE_DURATION_S,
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
        y: { duration: GUIDED_STEP_EXIT_DURATION_S, ease: guidedStepEase },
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

export const guidedPracticeLayerExitTransition = {
  opacity: { duration: GUIDED_STEP_EXIT_DURATION_S, ease: guidedStepEase },
  y: { duration: GUIDED_STEP_EXIT_DURATION_S, ease: guidedStepEase },
}

/** Header label / encouragement micro-transitions. */
export const guidedMicroFadeUp = {
  initial: { opacity: 0, y: 4 },
  animate: {
    opacity: 1,
    y: 0,
    transition: {
      duration: GUIDED_STEP_FADE_DURATION_S,
      ease: guidedStepEase,
    },
  },
  exit: {
    opacity: 0,
    y: -4,
    transition: { duration: GUIDED_STEP_EXIT_DURATION_S, ease: guidedStepEase },
  },
}

export const guidedNavOverlayTransition = {
  initial: { opacity: 0 },
  animate: { opacity: 1, transition: { duration: GUIDED_STEP_FADE_DURATION_S } },
  exit: { opacity: 0, transition: { duration: GUIDED_STEP_EXIT_DURATION_S } },
}

export const guidedStepContentClassName =
  "w-full will-change-[opacity,transform] transform-gpu"
