"use client"

/**
 * Guided lesson shell — render and navigation only.
 * DO NOT DUPLICATE LOGIC HERE: tutor evaluation, scoring, progress rules, and session
 * persistence live in lib/tutor/session-engine.ts, progress-manager, feedback-engine,
 * and /api/tutor/session. This file displays state and forwards user actions.
 */

import Link from "next/link"
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react"
import { useRouter } from "next/navigation"
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Loader2,
  Maximize2,
  Minimize2,
} from "lucide-react"
import { AnimatePresence, motion } from "framer-motion"

import {
  LessonAiLearningMode,
  type LessonAiLearningModeHandle,
  type LessonLearningProgressSnapshot,
} from "@/components/lesson-ai-learning-mode"
import { LearningProgressStrip } from "@/components/learning-progress-strip"
import { LessonCompletionCelebration } from "@/components/lesson-completion-celebration"
import { useLessonFocusMode } from "@/components/lesson-focus-mode-provider"
import { LessonSectionRenderer } from "@/components/lesson-section-renderer"
import { Button } from "@/components/ui/button"
import {
  GUIDED_STEP_TRANSITION_LOCK_MS,
  getGuidedStepVariants,
  guidedPracticeLayerTransition,
  guidedStepEase,
  type GuidedStepDirection,
} from "@/lib/guided-step-transition"
import {
  encouragementForLessonPercent,
  pickEncouragement,
} from "@/lib/learning-encouragement"
import { countCompletedFlowSteps } from "@/lib/learning-progress-metrics"
import {
  buildGuidedLessonFlowSteps,
  getGuidedFlowPhaseLabel,
} from "@/lib/lesson-guided-flow"
import { courseHref } from "@/lib/routes"
import {
  flushLessonSessionBeforeNavigate,
  fetchLessonSessionProgress,
  isLessonPassed,
  LESSON_PASSED_MASTERY_THRESHOLD,
  prefetchLessonRoute,
  readGuidedFlowPosition,
  saveGuidedFlowPosition,
} from "@/lib/tutor/lesson-navigation-client"
import { readClientSessionSnapshot } from "@/lib/tutor/tutor-session-client-state"
import type { TutorLessonPlanStep } from "@/lib/ai-tutor/types"
import type { TutorUiBootstrap } from "@/lib/ai-tutor/user-lesson-state"
import type { LessonSection } from "@/lib/types"
import { cn } from "@/lib/utils"

const ENCOURAGEMENT_DISMISS_MS = 5000

export type GuidedLessonFlowProps = {
  userId: string
  courseId: string
  courseTitle: string
  lessonId: string
  lessonTitle: string
  lessonSections: LessonSection[]
  tutorSteps: TutorLessonPlanStep[]
  tutorBootstrap: TutorUiBootstrap
  aiTutorEnabled: boolean
  guidedHasContent: boolean
  nextLessonHref: string | null
  prevLessonHref: string | null
  canMarkComplete: boolean
  lessonCompleted: boolean
  onMarkComplete: () => Promise<{ success: boolean; error?: string }>
  markCompleteBlockMessage?: string | null
  courseCompletedLessons?: number
  courseTotalLessons?: number
}

export function GuidedLessonFlow({
  userId,
  courseId,
  courseTitle,
  lessonId,
  lessonTitle,
  lessonSections,
  tutorSteps,
  tutorBootstrap,
  aiTutorEnabled,
  guidedHasContent,
  nextLessonHref,
  prevLessonHref,
  canMarkComplete,
  lessonCompleted,
  onMarkComplete,
  markCompleteBlockMessage,
  courseCompletedLessons,
  courseTotalLessons,
}: GuidedLessonFlowProps) {
  const router = useRouter()
  const {
    isFocusMode,
    isFocusModeHydrated,
    toggleFocusMode,
    appendFocusToLessonHref,
  } = useLessonFocusMode()

  const tutorRef = useRef<LessonAiLearningModeHandle | null>(null)
  const stepTransitionTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const encouragementTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const flowSteps = useMemo(
    () =>
      buildGuidedLessonFlowSteps({
        sections: lessonSections,
        tutorSteps,
        guidedHasContent,
      }),
    [lessonSections, tutorSteps, guidedHasContent]
  )

  const totalSteps = flowSteps.length
  const tutorTotalSteps = Math.max(1, tutorSteps.length)
  const hasTutorPractice = useMemo(
    () => flowSteps.some((s) => s.kind === "practice"),
    [flowSteps]
  )
  const summaryFlowIndex = useMemo(
    () => flowSteps.findIndex((s) => s.section?.type === "summary"),
    [flowSteps]
  )

  const [currentStepIndex, setCurrentStepIndex] = useState(0)
  const [completedThroughIndex, setCompletedThroughIndex] = useState(-1)
  const [flowHydrated, setFlowHydrated] = useState(false)
  const [isStepTransitioning, setIsStepTransitioning] = useState(false)
  const [stepDirection, setStepDirection] = useState<GuidedStepDirection>(1)
  const [isMarkingComplete, setIsMarkingComplete] = useState(false)
  const [isLessonNavigating, setIsLessonNavigating] = useState(false)

  const [liveMasteryPercent, setLiveMasteryPercent] = useState<number | null>(null)
  const [encouragementMessage, setEncouragementMessage] = useState<string | null>(null)
  const [showCompletionCard, setShowCompletionCard] = useState(false)
  const [localLessonCompleted, setLocalLessonCompleted] = useState(lessonCompleted)
  const [localCourseCompletedLessons, setLocalCourseCompletedLessons] = useState(
    courseCompletedLessons
  )

  const currentStep = flowSteps[currentStepIndex]
  const courseUrl = courseHref(courseId)

  const progressInputs = useMemo(
    () => ({
      completedThroughIndex,
      currentIndex: currentStepIndex,
      totalSteps,
    }),
    [completedThroughIndex, currentStepIndex, totalSteps]
  )

  const lessonStepsCompleted = countCompletedFlowSteps(progressInputs)

  const displayMastery =
    liveMasteryPercent ?? (localLessonCompleted ? 100 : null)

  const isLessonDone =
    localLessonCompleted ||
    (displayMastery != null && displayMastery >= LESSON_PASSED_MASTERY_THRESHOLD)

  const showEncouragement = useCallback((message: string) => {
    setEncouragementMessage(message)
    if (encouragementTimerRef.current) {
      clearTimeout(encouragementTimerRef.current)
    }
    encouragementTimerRef.current = setTimeout(() => {
      setEncouragementMessage(null)
      encouragementTimerRef.current = null
    }, ENCOURAGEMENT_DISMISS_MS)
  }, [])

  useLayoutEffect(() => {
    const saved = readGuidedFlowPosition(lessonId)
    if (saved !== null && totalSteps > 0) {
      setCurrentStepIndex(Math.min(saved, totalSteps - 1))
      setCompletedThroughIndex(Math.max(-1, saved - 1))
    }
    const snap = readClientSessionSnapshot(lessonId)
    if (snap?.masteryScore != null) {
      setLiveMasteryPercent(snap.masteryScore)
    }
    setFlowHydrated(true)
  }, [lessonId, totalSteps])

  useEffect(() => {
    setLocalLessonCompleted(lessonCompleted)
    if (lessonCompleted) {
      setShowCompletionCard(true)
    }
  }, [lessonCompleted])

  useEffect(() => {
    setLocalCourseCompletedLessons(courseCompletedLessons)
  }, [courseCompletedLessons])

  useEffect(() => {
    if (!flowHydrated || totalSteps === 0) return
    saveGuidedFlowPosition(lessonId, currentStepIndex)
  }, [lessonId, currentStepIndex, flowHydrated, totalSteps])

  useEffect(() => {
    if (prevLessonHref) prefetchLessonRoute(prevLessonHref)
    if (nextLessonHref) prefetchLessonRoute(nextLessonHref)
  }, [prevLessonHref, nextLessonHref])

  useEffect(() => {
    if (!hasTutorPractice || !flowHydrated) return
    let cancelled = false
    void fetchLessonSessionProgress(lessonId, tutorTotalSteps).then((progress) => {
      if (cancelled || !progress) return
      setLiveMasteryPercent(progress.mastery_score ?? 0)
      if (progress.completed) {
        setShowCompletionCard(true)
      }
    })
    return () => {
      cancelled = true
    }
  }, [hasTutorPractice, flowHydrated, lessonId, tutorTotalSteps])

  useEffect(() => {
    return () => {
      if (stepTransitionTimerRef.current) {
        clearTimeout(stepTransitionTimerRef.current)
      }
      if (encouragementTimerRef.current) {
        clearTimeout(encouragementTimerRef.current)
      }
    }
  }, [])

  const handleTutorProgressChange = useCallback(
    (snapshot: LessonLearningProgressSnapshot) => {
      setLiveMasteryPercent(snapshot.masteryScore)
      if (snapshot.encouragement) {
        showEncouragement(snapshot.encouragement)
      }
      if (
        snapshot.flowComplete ||
        snapshot.masteryScore >= LESSON_PASSED_MASTERY_THRESHOLD
      ) {
        setShowCompletionCard(true)
      }
    },
    [showEncouragement]
  )

  const beginStepTransition = useCallback(
    (direction: GuidedStepDirection, applyIndexChange: () => void) => {
      if (isStepTransitioning) return
      setStepDirection(direction)
      setIsStepTransitioning(true)
      if (stepTransitionTimerRef.current) {
        clearTimeout(stepTransitionTimerRef.current)
      }
      applyIndexChange()
      stepTransitionTimerRef.current = setTimeout(() => {
        setIsStepTransitioning(false)
        stepTransitionTimerRef.current = null
      }, GUIDED_STEP_TRANSITION_LOCK_MS)
    },
    [isStepTransitioning]
  )

  const goNext = useCallback(() => {
    const prevPercent =
      totalSteps > 0
        ? Math.round(
            (countCompletedFlowSteps({
              completedThroughIndex,
              currentIndex: currentStepIndex,
              totalSteps,
            }) /
              totalSteps) *
              100
          )
        : 0

    beginStepTransition(1, () => {
      const nextIndex = Math.min(currentStepIndex + 1, totalSteps - 1)
      setCompletedThroughIndex((prev) => Math.max(prev, currentStepIndex))
      setCurrentStepIndex(nextIndex)

      const nextPercent =
        totalSteps > 0
          ? Math.round(
              (countCompletedFlowSteps({
                completedThroughIndex: Math.max(completedThroughIndex, currentStepIndex),
                currentIndex: nextIndex,
                totalSteps,
              }) /
                totalSteps) *
                100
            )
          : 0

      const milestone = encouragementForLessonPercent(prevPercent, nextPercent)
      showEncouragement(
        milestone ?? pickEncouragement({ kind: "advance", lessonPercent: nextPercent })
      )
    })
  }, [
    beginStepTransition,
    completedThroughIndex,
    currentStepIndex,
    totalSteps,
    showEncouragement,
  ])

  const goBack = useCallback(() => {
    beginStepTransition(-1, () => {
      setCurrentStepIndex((i) => Math.max(i - 1, 0))
    })
  }, [beginStepTransition])

  const handlePracticeAdvance = useCallback(() => {
    goNext()
  }, [goNext])

  useEffect(() => {
    if (currentStepIndex >= totalSteps && totalSteps > 0) {
      setCurrentStepIndex(totalSteps - 1)
    }
  }, [currentStepIndex, totalSteps])

  const resolveLessonPassed = useCallback(async () => {
    const clientSnap =
      tutorRef.current?.getClientSnapshot() ?? readClientSessionSnapshot(lessonId)
    const clientMastery = clientSnap?.masteryScore ?? liveMasteryPercent ?? 0
    const progress = await fetchLessonSessionProgress(lessonId, tutorTotalSteps)
    const mastery = progress?.mastery_score ?? clientMastery
    const tutorCompleted = progress?.completed ?? false
    const reachedSummary =
      summaryFlowIndex >= 0 &&
      (completedThroughIndex >= summaryFlowIndex ||
        currentStepIndex >= summaryFlowIndex)

    return isLessonPassed({
      lessonCompleted: localLessonCompleted,
      masteryScore: mastery,
      tutorProgressCompleted: tutorCompleted,
      reachedSummary,
    })
  }, [
    lessonId,
    localLessonCompleted,
    tutorTotalSteps,
    summaryFlowIndex,
    completedThroughIndex,
    currentStepIndex,
    liveMasteryPercent,
  ])

  const navigateToLesson = useCallback(
    async (href: string, direction: "prev" | "next") => {
      if (!href || isLessonNavigating) return
      setIsLessonNavigating(true)
      try {
        if (currentStep?.kind === "practice") {
          await tutorRef.current?.flushSession().catch(() => undefined)
        }

        await flushLessonSessionBeforeNavigate({
          lessonId,
          flowIndex: currentStepIndex,
          flowSteps,
          tutorTotalSteps,
          clientSnapshot:
            tutorRef.current?.getClientSnapshot() ??
            readClientSessionSnapshot(lessonId),
        })

        if (direction === "next" && !localLessonCompleted) {
          const passed = await resolveLessonPassed()
          if (passed) {
            await onMarkComplete()
          }
        }

        router.push(appendFocusToLessonHref(href), { scroll: false })
      } finally {
        setIsLessonNavigating(false)
      }
    },
    [
      isLessonNavigating,
      currentStep?.kind,
      lessonId,
      currentStepIndex,
      flowSteps,
      tutorTotalSteps,
      localLessonCompleted,
      resolveLessonPassed,
      onMarkComplete,
      router,
      appendFocusToLessonHref,
    ]
  )

  async function handleMarkCompleteClick() {
    if (!canMarkComplete || localLessonCompleted) return
    setIsMarkingComplete(true)
    const result = await onMarkComplete()
    setIsMarkingComplete(false)
    if (result.success) {
      setLocalLessonCompleted(true)
      setShowCompletionCard(true)
      if (
        courseTotalLessons != null &&
        localCourseCompletedLessons != null &&
        !lessonCompleted
      ) {
        setLocalCourseCompletedLessons((n) =>
          n != null ? Math.min(courseTotalLessons, n + 1) : n
        )
      }
      showEncouragement(
        pickEncouragement({ kind: "milestone", lessonPercent: 100 })
      )
      router.refresh()
    }
  }

  if (!flowHydrated) {
    return (
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <header className="shrink-0 border-b border-border/50 bg-background/95 backdrop-blur">
          <div className="mx-auto flex w-full max-w-3xl items-center justify-center px-4 py-6">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        </header>
      </div>
    )
  }

  if (totalSteps === 0 || !currentStep) {
    return (
      <div className="flex flex-1 items-center justify-center p-8 text-center text-muted-foreground">
        <p>This lesson has no guided content yet.</p>
        {courseUrl ? (
          <Button variant="link" asChild className="mt-4">
            <Link href={courseUrl}>Back to course</Link>
          </Button>
        ) : null}
      </div>
    )
  }

  const isLastStep = currentStepIndex >= totalSteps - 1
  const isSummaryStep = currentStep.section?.type === "summary"
  const showContinue = currentStep.kind === "teach" && !isLastStep
  const immersiveFocus = isFocusModeHydrated && isFocusMode
  const isOnPracticeStep = currentStep.kind === "practice"

  const stepMotionVariants = useMemo(
    () => getGuidedStepVariants(stepDirection),
    [stepDirection]
  )

  const embeddedTutorFlow = useMemo(() => {
    if (!isOnPracticeStep || !currentStep.tutorStep) return undefined
    return {
      lockToStepNumber: currentStep.tutorStep.stepNumber,
      onAdvance: handlePracticeAdvance,
    }
  }, [isOnPracticeStep, currentStep, handlePracticeAdvance])

  const progressStrip = (
    <LearningProgressStrip
      lessonStepsCompleted={lessonStepsCompleted}
      lessonStepsTotal={totalSteps}
      lessonMasteryPercent={hasTutorPractice ? displayMastery : null}
      courseCompletedLessons={localCourseCompletedLessons}
      courseTotalLessons={courseTotalLessons}
      encouragement={encouragementMessage}
      compact={immersiveFocus}
    />
  )

  const focusModeToggle = (
    <Button
      type="button"
      variant={immersiveFocus ? "secondary" : "outline"}
      size="icon"
      className={cn(
        "h-9 w-9 shrink-0",
        immersiveFocus &&
          "fixed top-3 right-3 z-40 bg-background/90 shadow-md backdrop-blur-sm md:top-4 md:right-4"
      )}
      onClick={toggleFocusMode}
      aria-pressed={immersiveFocus}
      aria-label={immersiveFocus ? "Exit focus mode" : "Enter focus mode"}
    >
      {immersiveFocus ? (
        <Minimize2 className="h-4 w-4" />
      ) : (
        <Maximize2 className="h-4 w-4" />
      )}
    </Button>
  )

  return (
    <div
      className={cn(
        "relative flex min-h-0 flex-1 flex-col overflow-hidden",
        immersiveFocus && "bg-muted/20"
      )}
    >
      {immersiveFocus ? (
        <>
          <div
            className="pointer-events-none absolute inset-0 bg-muted/30 dark:bg-black/40"
            aria-hidden
          />
          <div
            className="pointer-events-none absolute inset-0 shadow-[inset_0_0_100px_rgba(0,0,0,0.04)] dark:shadow-[inset_0_0_120px_rgba(0,0,0,0.45)]"
            aria-hidden
          />
        </>
      ) : null}

      {isLessonNavigating ? (
        <div
          className="pointer-events-none absolute inset-0 z-50 flex items-center justify-center bg-background/40 backdrop-blur-[1px]"
          aria-hidden
        >
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      ) : null}

      {immersiveFocus ? focusModeToggle : null}

      <div
        className={cn(
          "relative z-10 flex min-h-0 flex-1 flex-col overflow-hidden",
          immersiveFocus && "mx-auto w-full max-w-3xl"
        )}
      >
        <header
          className={cn(
            "shrink-0 backdrop-blur",
            immersiveFocus
              ? "border-none bg-transparent px-4 pb-2 pt-12 md:px-6 md:pt-14"
              : "border-b border-border/50 bg-background/95"
          )}
        >
          {immersiveFocus ? (
            <div className="mx-auto w-full max-w-3xl">{progressStrip}</div>
          ) : (
            <>
              <div className="mx-auto flex w-full max-w-3xl items-center justify-between gap-3 px-4 py-3 md:px-6">
                <Button
                  variant="ghost"
                  size="sm"
                  className="shrink-0 gap-1.5 -ml-2"
                  asChild
                >
                  <Link href={courseUrl ?? `/courses/${courseId}`}>
                    <ArrowLeft className="h-4 w-4" />
                    <span className="hidden sm:inline truncate max-w-[10rem]">
                      {courseTitle}
                    </span>
                    <span className="sm:hidden">Exit</span>
                  </Link>
                </Button>
                <div className="min-w-0 flex-1 text-center">
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    {getGuidedFlowPhaseLabel(currentStep)}
                  </p>
                  <p className="text-sm font-semibold tabular-nums">
                    Step {currentStepIndex + 1} of {totalSteps}
                  </p>
                </div>
                {focusModeToggle}
              </div>
              <div className="mx-auto w-full max-w-3xl px-4 pb-3 md:px-6">
                {progressStrip}
                <p className="mt-2 truncate text-center text-xs text-muted-foreground">
                  {currentStep.label}
                </p>
              </div>
            </>
          )}
        </header>

        <main
          className={cn(
            "min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain",
            immersiveFocus && "rounded-t-2xl bg-background/98 shadow-sm"
          )}
        >
          <div className="mx-auto w-full max-w-3xl px-4 py-6 md:px-6 md:py-8">
            {showCompletionCard && isLessonDone ? (
              <LessonCompletionCelebration
                open
                lessonTitle={lessonTitle}
                masteryPercent={displayMastery ?? 100}
                onDismiss={() => setShowCompletionCard(false)}
                className="mb-6"
              />
            ) : null}

            <div className="relative min-h-[min(52vh,30rem)]">
              <AnimatePresence mode="wait" initial={false}>
                {currentStep.kind === "teach" && currentStep.section ? (
                  <motion.div
                    key={currentStep.id}
                    variants={stepMotionVariants}
                    initial="initial"
                    animate="animate"
                    exit="exit"
                    className="w-full will-change-[opacity,transform]"
                  >
                    <LessonSectionRenderer
                      section={currentStep.section}
                      index={currentStepIndex}
                      total={totalSteps}
                      completed={currentStepIndex <= completedThroughIndex}
                      explanationText={
                        lessonSections.find((s) => s.type === "explanation")
                          ?.content
                      }
                      lessonTitle={lessonTitle}
                      variant="guided"
                    />
                  </motion.div>
                ) : null}
              </AnimatePresence>

              {hasTutorPractice ? (
                <motion.div
                  key={`tutor-${lessonId}`}
                  initial={false}
                  animate={
                    isOnPracticeStep
                      ? { opacity: 1, y: 0, pointerEvents: "auto" as const }
                      : {
                          opacity: 0,
                          y: 8,
                          pointerEvents: "none" as const,
                        }
                  }
                  transition={
                    isOnPracticeStep
                      ? guidedPracticeLayerTransition
                      : {
                          opacity: { duration: 0.18, ease: guidedStepEase },
                          y: { duration: 0.18, ease: guidedStepEase },
                        }
                  }
                  className={cn(
                    "w-full",
                    !isOnPracticeStep &&
                      "pointer-events-none absolute inset-0 h-0 overflow-hidden opacity-0"
                  )}
                  aria-hidden={!isOnPracticeStep}
                >
                  <LessonAiLearningMode
                    ref={tutorRef}
                    userId={userId}
                    lessonId={lessonId}
                    lessonTitle={lessonTitle}
                    steps={tutorSteps}
                    tutorBootstrap={tutorBootstrap}
                    aiTutorEnabled={aiTutorEnabled}
                    guidedHasContent={guidedHasContent}
                    nextLessonHref={nextLessonHref}
                    className="min-h-0"
                    isFocusMode={immersiveFocus}
                    hideFocusModeToggle
                    embeddedFlow={embeddedTutorFlow}
                    suppressSessionChrome
                    onLearningProgressChange={handleTutorProgressChange}
                  />
                </motion.div>
              ) : null}
            </div>
          </div>
        </main>

        <footer
          className={cn(
            "shrink-0 px-4 py-4 md:px-6",
            immersiveFocus
              ? "border-t border-border/30 bg-background/95"
              : "border-t border-border/50 bg-background"
          )}
        >
          <div className="mx-auto flex w-full max-w-3xl flex-col gap-3">
            {!immersiveFocus && (prevLessonHref || nextLessonHref) ? (
              <div className="flex items-center justify-between gap-2 border-b border-border/40 pb-3">
                {prevLessonHref ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isLessonNavigating}
                    onClick={() => void navigateToLesson(prevLessonHref, "prev")}
                    className="gap-1.5"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    Previous lesson
                  </Button>
                ) : (
                  <div className="w-0 shrink-0" aria-hidden />
                )}
                {nextLessonHref ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isLessonNavigating}
                    onClick={() => void navigateToLesson(nextLessonHref, "next")}
                    className={cn("gap-1.5", !prevLessonHref && "ml-auto")}
                  >
                    Next lesson
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                ) : null}
              </div>
            ) : null}

            {!immersiveFocus && isSummaryStep && !localLessonCompleted ? (
              <div className="flex flex-col items-stretch gap-2 sm:flex-row sm:justify-center">
                <Button
                  type="button"
                  variant="default"
                  disabled={!canMarkComplete || isMarkingComplete}
                  onClick={() => void handleMarkCompleteClick()}
                >
                  {isMarkingComplete ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="mr-2 h-4 w-4" />
                  )}
                  Mark lesson complete
                </Button>
                {markCompleteBlockMessage ? (
                  <p className="text-center text-xs text-amber-700 dark:text-amber-400">
                    {markCompleteBlockMessage}
                  </p>
                ) : null}
              </div>
            ) : null}

            <div className="flex items-center justify-between gap-3">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={currentStepIndex === 0 || isStepTransitioning}
                onClick={goBack}
              >
                <ArrowLeft className="mr-1.5 h-4 w-4" />
                Back
              </Button>

              {showContinue ? (
                <Button
                  type="button"
                  size="sm"
                  disabled={isStepTransitioning}
                  onClick={goNext}
                >
                  Continue
                  <ArrowRight className="ml-1.5 h-4 w-4" />
                </Button>
              ) : isLastStep && nextLessonHref ? (
                <Button
                  type="button"
                  size="sm"
                  disabled={isLessonNavigating}
                  onClick={() => void navigateToLesson(nextLessonHref, "next")}
                >
                  {isLessonNavigating ? (
                    <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                  ) : (
                    <ArrowRight className="ml-1.5 h-4 w-4" />
                  )}
                  Next lesson
                </Button>
              ) : isLastStep && !immersiveFocus ? (
                <Button size="sm" variant="secondary" asChild>
                  <Link href={courseUrl ?? `/courses/${courseId}`}>Finish</Link>
                </Button>
              ) : isLastStep && immersiveFocus ? (
                <div className="w-20" aria-hidden />
              ) : currentStep.kind === "practice" ? (
                <p className="flex-1 text-center text-xs text-muted-foreground">
                  Submit your answer above to continue
                </p>
              ) : (
                <div className="w-20" aria-hidden />
              )}
            </div>
          </div>
        </footer>
      </div>
    </div>
  )
}
