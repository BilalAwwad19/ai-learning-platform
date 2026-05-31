"use client"

/**
 * UI LAYER — render and navigation only. DO NOT DUPLICATE LOGIC.
 * Tutor evaluation: lib/tutor/session-engine.ts + POST /api/tutor/session.
 * Course completion: lib/course-completion.ts via server enrichment.
 * Lesson pass: lib/tutor/mastery-constants.ts via isLessonPassed().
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
import { GuidedLearningStageRail } from "@/components/guided-learning-stage-rail"
import { GuidedStepStageShell } from "@/components/guided-step-stage-shell"
import { LearningProgressStrip } from "@/components/learning-progress-strip"
import { LessonCompletionCelebration } from "@/components/lesson-completion-celebration"
import { useLessonFocusMode } from "@/components/lesson-focus-mode-provider"
import { LessonSectionRenderer } from "@/components/lesson-section-renderer"
import { Button } from "@/components/ui/button"
import {
  getGuidedStageConfig,
  resolveGuidedLearningStage,
} from "@/lib/guided-learning-stages"
import {
  GUIDED_CONTENT_CONTAINER,
  GUIDED_LAYOUT_MAX_WIDTH,
  GUIDED_MAIN_VERTICAL_PADDING,
} from "@/lib/guided-layout"
import {
  GUIDED_STEP_CONTENT_MIN_HEIGHT,
  GUIDED_STEP_TRANSITION_LOCK_MS,
  getGuidedStepVariants,
  guidedNavOverlayTransition,
  guidedPracticeLayerExitTransition,
  guidedPracticeLayerTransition,
  guidedStepContentClassName,
  type GuidedStepDirection,
} from "@/lib/guided-step-transition"
import {
  encouragementForLessonPercent,
  pickEncouragementUnique,
} from "@/lib/learning-encouragement"
import {
  countCompletedFlowSteps,
  flowStepsProgressPercent,
} from "@/lib/learning-progress-metrics"
import {
  buildGuidedLessonFlowSteps,
} from "@/lib/lesson-guided-flow"
import { ds } from "@/lib/design-system"
import { courseHref } from "@/lib/routes"
import {
  flushLessonSessionBeforeNavigate,
  fetchLessonSessionProgress,
  isLessonPassed,
  prefetchLessonRoute,
  readGuidedFlowPosition,
  saveGuidedFlowPosition,
} from "@/lib/tutor/lesson-navigation-client"
import { readClientSessionSnapshot } from "@/lib/tutor/tutor-session-client-state"
import type { TutorLessonPlanStep } from "@/lib/ai-tutor/types"
import type { TutorUiBootstrap } from "@/lib/ai-tutor/user-lesson-state"
import type { LessonSection } from "@/lib/types"
import { isLessonMasteryPassing } from "@/lib/tutor/mastery-constants"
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
  const mainScrollRef = useRef<HTMLElement | null>(null)
  const stepTransitionTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const encouragementTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const recentEncouragementRef = useRef<string[]>([])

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
  const isOnPracticeStep = currentStep?.kind === "practice"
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
    (displayMastery != null && isLessonMasteryPassing(displayMastery))

  const showEncouragement = useCallback((message: string) => {
    setEncouragementMessage(message)
    recentEncouragementRef.current = [
      ...recentEncouragementRef.current,
      message,
    ].slice(-8)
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
    setFlowHydrated(true)
  }, [lessonId, totalSteps])

  useEffect(() => {
    if (flowHydrated) return
    const timeout = window.setTimeout(() => setFlowHydrated(true), 12_000)
    return () => window.clearTimeout(timeout)
  }, [flowHydrated])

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
        isLessonMasteryPassing(snapshot.masteryScore)
      ) {
        setShowCompletionCard(true)
      }
    },
    [showEncouragement]
  )

  useEffect(() => {
    if (!isOnPracticeStep || !flowHydrated || !hasTutorPractice) return
    let cancelled = false
    void fetchLessonSessionProgress(lessonId, tutorTotalSteps).then((progress) => {
      if (cancelled || !progress) return
      setLiveMasteryPercent(progress.mastery_score ?? 0)
    })
    return () => {
      cancelled = true
    }
  }, [
    isOnPracticeStep,
    flowHydrated,
    currentStepIndex,
    lessonId,
    tutorTotalSteps,
    hasTutorPractice,
  ])

  const scrollContentToStepStart = useCallback(() => {
    const main = mainScrollRef.current
    if (!main) return
    const anchor = main.querySelector<HTMLElement>("[data-guided-step-anchor]")
    if (!anchor) return
    const mainRect = main.getBoundingClientRect()
    const anchorRect = anchor.getBoundingClientRect()
    const targetTop = anchorRect.top - mainRect.top + main.scrollTop - 8
    if (Math.abs(main.scrollTop - targetTop) > 32) {
      main.scrollTo({ top: Math.max(0, targetTop), behavior: "smooth" })
    }
  }, [])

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
        scrollContentToStepStart()
      }, GUIDED_STEP_TRANSITION_LOCK_MS)
    },
    [isStepTransitioning, scrollContentToStepStart]
  )

  const goNext = useCallback(() => {
    const prevPercent = flowStepsProgressPercent(progressInputs)

    beginStepTransition(1, () => {
      const nextIndex = Math.min(currentStepIndex + 1, totalSteps - 1)
      setCompletedThroughIndex((prev) => Math.max(prev, currentStepIndex))
      setCurrentStepIndex(nextIndex)

      const nextPercent = flowStepsProgressPercent({
        completedThroughIndex: Math.max(completedThroughIndex, currentStepIndex),
        currentIndex: nextIndex,
        totalSteps,
      })

      const milestone = encouragementForLessonPercent(
        prevPercent,
        nextPercent,
        recentEncouragementRef.current
      )
      showEncouragement(
        milestone ??
          pickEncouragementUnique(
            { kind: "advance", lessonPercent: nextPercent },
            recentEncouragementRef.current
          )
      )
    })
  }, [
    beginStepTransition,
    completedThroughIndex,
    currentStepIndex,
    progressInputs,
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

  useEffect(() => {
    if (!showCompletionCard || !isLessonDone) return
    const main = mainScrollRef.current
    if (!main) return
    main.scrollTo({ top: 0, behavior: "smooth" })
  }, [showCompletionCard, isLessonDone])

  const resolveLessonPassed = useCallback(async () => {
    const progress = await fetchLessonSessionProgress(lessonId, tutorTotalSteps)
    const mastery = progress?.mastery_score ?? liveMasteryPercent ?? 0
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
        pickEncouragementUnique(
          { kind: "milestone", lessonPercent: 100 },
          recentEncouragementRef.current
        )
      )
      router.refresh()
    }
  }

  const embeddedTutorFlow = useMemo(() => {
    if (!isOnPracticeStep || !currentStep?.tutorStep) return undefined
    return {
      lockToStepNumber: currentStep.tutorStep.stepNumber,
      onAdvance: handlePracticeAdvance,
    }
  }, [isOnPracticeStep, currentStep, handlePracticeAdvance])

  if (!flowHydrated) {
    return (
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <header className={cn("shrink-0", ds.learning.headerBar)}>
          <div
            className={cn(
              GUIDED_CONTENT_CONTAINER,
              "flex items-center justify-center py-6"
            )}
          >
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
  const currentStage = resolveGuidedLearningStage(currentStep)

  const nextFlowStep =
    currentStepIndex < totalSteps - 1 ? flowSteps[currentStepIndex + 1] : null
  const continueLabel = nextFlowStep
    ? `Continue to ${getGuidedStageConfig(resolveGuidedLearningStage(nextFlowStep)).label}`
    : "Continue"

  const stepMotionVariants = getGuidedStepVariants(stepDirection)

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

  const stageRail = (
    <GuidedLearningStageRail
      flowSteps={flowSteps}
      currentStepIndex={currentStepIndex}
      compact={immersiveFocus}
      className="mt-2"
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

      <AnimatePresence>
        {isLessonNavigating ? (
          <motion.div
            key="lesson-nav-overlay"
            className="pointer-events-none absolute inset-0 z-50 flex items-center justify-center bg-background/40 backdrop-blur-[1px]"
            aria-hidden
            {...guidedNavOverlayTransition}
          >
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </motion.div>
        ) : null}
      </AnimatePresence>

      {immersiveFocus ? focusModeToggle : null}

      <div
        className={cn(
          "relative z-10 flex min-h-0 flex-1 flex-col overflow-hidden",
          immersiveFocus && cn("w-full", GUIDED_LAYOUT_MAX_WIDTH, "mx-auto")
        )}
      >
        <header
          className={cn(
            "shrink-0 backdrop-blur",
            immersiveFocus
              ? cn(GUIDED_CONTENT_CONTAINER, "border-none bg-transparent pb-2 pt-12 md:pt-14")
              : ds.learning.headerBar
          )}
        >
          {immersiveFocus ? (
            <>
              {progressStrip}
              {stageRail}
            </>
          ) : (
            <>
              <div
                className={cn(
                  GUIDED_CONTENT_CONTAINER,
                  "flex items-center justify-between gap-3 py-3"
                )}
              >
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
                <p className="min-w-0 flex-1 truncate px-2 text-center text-sm font-semibold leading-tight">
                  {lessonTitle}
                </p>
                {focusModeToggle}
              </div>
              <div className={cn(GUIDED_CONTENT_CONTAINER, "pb-3")}>
                {progressStrip}
                {stageRail}
              </div>
            </>
          )}
        </header>

        <main
          ref={mainScrollRef}
          className={cn(
            "min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain scroll-smooth",
            immersiveFocus && "rounded-t-2xl bg-background/98 shadow-sm"
          )}
        >
          <div className={cn(GUIDED_CONTENT_CONTAINER, GUIDED_MAIN_VERTICAL_PADDING)}>
            <AnimatePresence initial={false}>
              {showCompletionCard && isLessonDone ? (
                <LessonCompletionCelebration
                  key="lesson-complete"
                  open
                  lessonTitle={lessonTitle}
                  masteryPercent={displayMastery ?? 100}
                  onDismiss={() => setShowCompletionCard(false)}
                  className="mb-6"
                />
              ) : null}
            </AnimatePresence>

            <div
              className="relative"
              style={{ minHeight: GUIDED_STEP_CONTENT_MIN_HEIGHT }}
              data-guided-step-anchor
            >
              <AnimatePresence mode="wait" initial={false}>
                {currentStep.kind === "teach" && currentStep.section ? (
                  <motion.div
                    key={currentStep.id}
                    variants={stepMotionVariants}
                    initial="initial"
                    animate="animate"
                    exit="exit"
                    className={guidedStepContentClassName}
                  >
                    <GuidedStepStageShell
                      stage={currentStage}
                      flowStep={currentStep}
                      stepIndex={currentStepIndex}
                      totalSteps={totalSteps}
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
                        contentOnly
                      />
                    </GuidedStepStageShell>
                  </motion.div>
                ) : currentStep.kind === "teach" ? (
                  <div
                    className={cn(
                      guidedStepContentClassName,
                      ds.surface.calloutDashed,
                      ds.learning.panelPad,
                      "text-center"
                    )}
                  >
                    <p className={ds.typography.subsectionTitle}>
                      Section unavailable
                    </p>
                    <p className={cn(ds.typography.description, "mt-2")}>
                      This part of the lesson is missing content. Use Continue or return to the course.
                    </p>
                  </div>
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
                          y: 6,
                          pointerEvents: "none" as const,
                        }
                  }
                  transition={
                    isOnPracticeStep
                      ? guidedPracticeLayerTransition
                      : guidedPracticeLayerExitTransition
                  }
                  className={cn(
                    "w-full",
                    !isOnPracticeStep &&
                      "pointer-events-none absolute inset-0 h-0 overflow-hidden opacity-0"
                  )}
                  aria-hidden={!isOnPracticeStep}
                >
                  <GuidedStepStageShell
                    stage={currentStage}
                    flowStep={currentStep}
                    stepIndex={currentStepIndex}
                    totalSteps={totalSteps}
                    scrollable={false}
                    showChrome={isOnPracticeStep}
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
                  </GuidedStepStageShell>
                </motion.div>
              ) : null}
            </div>
          </div>
        </main>

        <footer
          className={cn(
            "flex shrink-0 flex-col gap-3",
            immersiveFocus
              ? cn(GUIDED_CONTENT_CONTAINER, "border-t border-border/30 bg-background/95 py-4")
              : cn(GUIDED_CONTENT_CONTAINER, ds.learning.footerBar, ds.learning.footerPad)
          )}
        >
            {!immersiveFocus && (prevLessonHref || nextLessonHref) ? (
              <div
                className={cn(
                  "flex items-center justify-between gap-2 border-b pb-3",
                  ds.border.subtle
                )}
              >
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
                  className="max-w-[min(100%,14rem)] sm:max-w-none"
                >
                  <span className="truncate">{continueLabel}</span>
                  <ArrowRight className="ml-1.5 h-4 w-4 shrink-0" />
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
        </footer>
      </div>
    </div>
  )
}
