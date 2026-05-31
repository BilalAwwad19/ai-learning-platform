"use client"

/**
 * Guided practice UI — render-only. Submits to /api/tutor/session.
 * DO NOT DUPLICATE LOGIC HERE: evaluation, scoring, difficulty, mistakes, and progress
 * live in lib/tutor/session-engine.ts (+ free-tutor-engine, progress-manager, feedback-engine).
 */

import { AnimatePresence, motion } from "framer-motion"
import Link from "next/link"
import {
  ChevronDown,
  CheckCircle2,
  Circle,
  Loader2,
  Maximize2,
  Minimize2,
  PanelRightOpen,
  Send,
  Sparkles,
} from "lucide-react"
import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react"

import {
  buildTutorBootstrapSyncKey,
  extractTutorBootstrapSyncPrimitives,
} from "@/lib/ai-tutor/bootstrap-sync-key"

import {
  GuidedStepPanel,
  getAnswerPlaceholder,
} from "@/components/guided-step-panel"
import { TutorCoachThread } from "@/components/tutor-coach-thread"
import { TutorThinkingIndicator } from "@/components/tutor-thinking-indicator"
import { TutorFeedbackError } from "@/components/tutor-feedback-error"
import { TutorFeedbackPanel } from "@/components/tutor-feedback-panel"
import { LessonEmptyState } from "@/components/lesson-content-state"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { ScrollArea } from "@/components/ui/scroll-area"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Textarea } from "@/components/ui/textarea"
import type { TutorLessonPlanStep } from "@/lib/ai-tutor/types"
import type {
  TutorLastFeedbackPayload,
  TutorUiBootstrap,
} from "@/lib/ai-tutor/user-lesson-state"
import { PremiumProgressBar } from "@/components/premium-progress-bar"
import {
  getPremiumFadeUpVariants,
  GUIDED_STEP_ENTER_DELAY_S,
  GUIDED_STEP_FADE_DURATION_S,
  GUIDED_STEP_EXIT_DURATION_S,
  guidedStepContentClassName,
  guidedStepEase,
} from "@/lib/guided-step-transition"
import { pickEncouragementUnique } from "@/lib/learning-encouragement"
import { LESSON_MASTERY_PASS_THRESHOLD } from "@/lib/tutor/mastery-constants"
import { inferTutorStatusFromPayload } from "@/lib/tutor/tutor-response-display"
import { buildTutorUIState } from "@/lib/tutor/tutor-feedback-presenter"
import {
  pickTutorThinkingMessage,
  waitForTutorReveal,
} from "@/lib/tutor/tutor-reveal-timing"
import { resolveStructuredPracticeQuizQuestion } from "@/lib/lesson-sections"
import { notify } from "@/lib/notify"
import { syncTutorProgressStep } from "@/lib/tutor/lesson-navigation-client"
import {
  emptyClientSnapshot,
  readClientSessionSnapshot,
  reconcileTutorSessionView,
  writeClientSessionSnapshot,
  type PersistedTutorProgress,
  type SessionDifficulty,
  type TutorClientSessionSnapshot,
  type TutorStepFeedbackSnapshot,
} from "@/lib/tutor/tutor-session-client-state"
import { ds } from "@/lib/design-system"
import { cn } from "@/lib/utils"

type TutorApiResponse = {
  feedback: string
  evaluation: string
  score: number
  current_step: number
  next_step: number
  next_step_label: string
  should_advance: boolean
  hint: string
  evaluation_source: "openai" | "rule"
  status: "correct" | "partial" | "wrong"
  encouragement?: string
  attempt_count?: number
}

function resolveTutorStepQuestion(step: TutorLessonPlanStep): string {
  if (step.mode === "practice" || step.mode === "quiz") {
    const structured = resolveStructuredPracticeQuizQuestion({
      sectionType: step.mode,
      content: step.bodyMarkdown,
      explanationText: step.objective,
      lessonTitle: step.title,
    })
    if (structured.question?.trim()) return structured.question.trim()
  }
  const objective = step.objective?.trim()
  if (objective) {
    return objective.length > 220 ? `${objective.slice(0, 217).trim()}…` : objective
  }
  return step.title?.trim() || `Step ${step.stepNumber}`
}

type RecommendationPayload = {
  mode: "next" | "review" | "none"
  lessonId: string | null
  reason: string
}

function stepFeedbackToApiResponse(f: TutorStepFeedbackSnapshot): TutorApiResponse {
  const score = f.score
  return {
    ...f,
    status: inferTutorStatusFromPayload({ score }),
  }
}

function buildInitialSessionView(
  lessonId: string,
  totalSteps: number,
  tutorBootstrap: TutorUiBootstrap
) {
  const clientSnapshot =
    typeof window !== "undefined" ? readClientSessionSnapshot(lessonId) : null
  return reconcileTutorSessionView({
    lessonId,
    totalSteps,
    bootstrap: tutorBootstrap,
    serverProgress: null,
    clientSnapshot,
  })
}

export interface LessonAiLearningModeProps {
  userId: string
  lessonId: string
  lessonTitle: string
  steps: TutorLessonPlanStep[]
  tutorBootstrap: TutorUiBootstrap
  aiTutorEnabled: boolean
  practiceQuestionsError?: string | null
  guidedHasContent: boolean
  className?: string
  isFocusMode?: boolean
  onIsFocusModeChange?: (enabled: boolean) => void
  nextLessonHref?: string | null
  /** When true, parent renders global focus controls (toolbar / shared toggle). */
  hideFocusModeToggle?: boolean
  /** Parent-guided lesson flow: single tutor step + advance callback. */
  embeddedFlow?: {
    lockToStepNumber: number
    onAdvance: () => void
  }
  /** Hide step tabs, stats, and duplicate progress chrome (used inside GuidedLessonFlow). */
  suppressSessionChrome?: boolean
  /** Live tutor progress for parent progress UI (fires after each answer). */
  onLearningProgressChange?: (snapshot: LessonLearningProgressSnapshot) => void
}

export type LessonLearningProgressSnapshot = {
  masteryScore: number
  furthestStepReached: number
  totalSteps: number
  flowComplete: boolean
  completedStepNumbers: number[]
  encouragement?: string
  lastAnswerStatus?: "correct" | "partial" | "wrong"
}

export type LessonAiLearningModeHandle = {
  flushSession: () => Promise<void>
  getClientSnapshot: () => TutorClientSessionSnapshot
}

function clampStep(n: number, total: number): number {
  if (!Number.isFinite(n) || total < 1) return 1
  return Math.min(Math.max(1, Math.floor(n)), total)
}

function restoredToResult(f: TutorLastFeedbackPayload): TutorApiResponse {
  const parsedNextStep =
    Number.parseInt(String(f.next_step).match(/\d+/)?.[0] ?? "", 10) || f.step_number
  const score = f.score
  return {
    feedback: f.feedback,
    evaluation: f.evaluation,
    score,
    current_step: f.step_number,
    next_step: parsedNextStep,
    next_step_label: f.next_step,
    should_advance: f.should_advance,
    hint: f.hint,
    evaluation_source: "openai",
    status: score >= 10 ? "correct" : score >= 6 ? "partial" : "wrong",
  }
}

function AnimatedLessonProgress({
  value,
  complete,
}: {
  value: number
  complete: boolean
}) {
  const pct = complete ? 100 : Math.min(100, Math.max(0, value))
  return <PremiumProgressBar value={pct} />
}

function StepNav({
  steps,
  currentStep,
  flowComplete,
  isFocusMode,
  isStepDone,
  onSelect,
}: {
  steps: TutorLessonPlanStep[]
  currentStep: number
  flowComplete: boolean
  isFocusMode: boolean
  isStepDone: (n: number) => boolean
  onSelect: (n: number) => void
}) {
  return (
    <div
      className={cn(
        "flex gap-1.5 overflow-x-auto pb-0.5 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
        isFocusMode && "gap-2 py-0.5"
      )}
      aria-label="Guided lesson sections"
      role="tablist"
    >
      {steps.map((s) => {
        const active = s.stepNumber === currentStep
        const done = isStepDone(s.stepNumber)
        return (
          <button
            key={s.stepNumber}
            type="button"
            role="tab"
            aria-selected={active}
            title={s.title}
            onClick={() => onSelect(s.stepNumber)}
            disabled={flowComplete && !active}
            className={cn(
              "flex shrink-0 items-center gap-1.5 rounded-full border font-medium transition-colors",
              "hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              isFocusMode ? "px-3 py-1.5 text-xs sm:text-sm" : "px-2 py-0.5 text-[11px]",
              active && "border-primary bg-primary/10 text-primary",
              !active && "border-border bg-background text-muted-foreground",
              done && !active && "border-green-500/35 bg-green-500/10"
            )}
          >
            {done ? (
              <CheckCircle2 className="h-3.5 w-3.5 text-green-600 shrink-0" />
            ) : (
              <Circle className="h-3.5 w-3.5 shrink-0" />
            )}
            <span className={cn(isFocusMode ? "max-w-[9rem] sm:max-w-[12rem]" : "max-w-[7rem] sm:max-w-[10rem]", "truncate")}>
              {s.title}
            </span>
          </button>
        )
      })}
    </div>
  )
}

export const LessonAiLearningMode = forwardRef<
  LessonAiLearningModeHandle,
  LessonAiLearningModeProps
>(function LessonAiLearningMode(
  {
  userId,
  lessonId,
  lessonTitle,
  steps,
  tutorBootstrap,
  aiTutorEnabled,
  practiceQuestionsError = null,
  guidedHasContent,
  className,
  isFocusMode = false,
  onIsFocusModeChange,
  nextLessonHref,
  hideFocusModeToggle = false,
  embeddedFlow,
  suppressSessionChrome = false,
  onLearningProgressChange,
},
  ref
) {
  void userId
  void aiTutorEnabled
  const totalSteps = steps.length
  const initialSessionView = buildInitialSessionView(lessonId, totalSteps, tutorBootstrap)
  const initialStepFeedback = initialSessionView.stepFeedback
  const initialCurrentStep = initialSessionView.currentStep
  const initialStepResult = initialStepFeedback[initialCurrentStep] ?? null

  const [currentStep, setCurrentStep] = useState(initialCurrentStep)
  const [furthestStepReached, setFurthestStepReached] = useState(
    initialSessionView.furthestStepReached
  )
  const [completedStepNumbers, setCompletedStepNumbers] = useState<number[]>(
    () => initialSessionView.completedStepNumbers
  )
  const [flowComplete, setFlowComplete] = useState(initialSessionView.flowComplete)
  const [userInput, setUserInput] = useState(
    () => initialSessionView.stepDrafts[initialCurrentStep] ?? ""
  )
  const [attemptCount, setAttemptCount] = useState(
    () => initialSessionView.attemptCountByStep[initialCurrentStep] ?? 0
  )
  const [feedback, setFeedback] = useState(initialStepResult?.feedback ?? "")
  const [hintShown, setHintShown] = useState(Boolean(initialStepResult?.hint))
  const [masteryScore, setMasteryScore] = useState(initialSessionView.masteryScore)
  const [sessionDifficulty, setSessionDifficulty] = useState<SessionDifficulty>(
    () => initialSessionView.sessionDifficulty
  )
  const [recommendedNextLessonHref, setRecommendedNextLessonHref] = useState<string | null>(
    nextLessonHref ?? null
  )
  const [isReviewRecommended, setIsReviewRecommended] = useState(false)
  const [recommendationReason, setRecommendationReason] = useState<string>("")
  const [attemptCountByStep, setAttemptCountByStep] = useState<Record<number, number>>({})
  const [stepDrafts, setStepDrafts] = useState<Record<number, string>>(
    () => initialSessionView.stepDrafts
  )
  const [stepFeedback, setStepFeedback] = useState<Record<number, TutorApiResponse>>(
    () => {
      const mapped: Record<number, TutorApiResponse> = {}
      for (const [key, value] of Object.entries(initialStepFeedback)) {
        mapped[Number(key)] = stepFeedbackToApiResponse(value)
      }
      return mapped
    }
  )
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [isStepTransitioning, setIsStepTransitioning] = useState(false)
  const [answerHistory, setAnswerHistory] = useState(initialSessionView.answerHistory)
  const [streakCount, setStreakCount] = useState(initialSessionView.streakCount)
  const [xpPoints, setXpPoints] = useState(initialSessionView.xpPoints)
  const [encouragement, setEncouragement] = useState("")
  const [feedbackOpen, setFeedbackOpen] = useState(false)
  const [lastResult, setLastResult] = useState<TutorApiResponse | null>(() =>
    initialStepResult ? stepFeedbackToApiResponse(initialStepResult) : null
  )
  const [lastSubmittedAnswer, setLastSubmittedAnswer] = useState<string | null>(
    null
  )
  const [stepStartedAt, setStepStartedAt] = useState<number>(() => Date.now())

  const tutorBootstrapRef = useRef(tutorBootstrap)
  tutorBootstrapRef.current = tutorBootstrap

  const currentStepRef = useRef(currentStep)
  const stepDraftsRef = useRef<Record<number, string>>({})
  const stepFeedbackRef = useRef<Record<number, TutorApiResponse>>({})
  const attemptCountRef = useRef<Record<number, number>>({})
  const prevLessonIdRef = useRef<string | null>(lessonId)
  const lessonIdRef = useRef(lessonId)
  const totalStepsRef = useRef(totalSteps)
  const serverProgressRef = useRef<PersistedTutorProgress | null>(null)
  const sessionHydratedRef = useRef(false)
  const submitInFlightRef = useRef(false)
  const lastSubmitAtRef = useRef(0)
  const recentTutorPhrasesRef = useRef<string[]>([])
  const [thinkingMessage, setThinkingMessage] = useState("")
  const stepSyncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const draftSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    lessonIdRef.current = lessonId
    totalStepsRef.current = totalSteps
    currentStepRef.current = currentStep
    stepDraftsRef.current = stepDrafts
    stepFeedbackRef.current = stepFeedback
    attemptCountRef.current = attemptCountByStep
  }, [lessonId, totalSteps, currentStep, stepDrafts, stepFeedback, attemptCountByStep])

  const bootstrapPrimitives = extractTutorBootstrapSyncPrimitives(
    lessonId,
    totalSteps,
    tutorBootstrap
  )

  const bootstrapSyncKey = useMemo(
    () => buildTutorBootstrapSyncKey(bootstrapPrimitives),
    [
      bootstrapPrimitives.lessonId,
      bootstrapPrimitives.totalSteps,
      bootstrapPrimitives.activeStep,
      bootstrapPrimitives.furthestStepReached,
      bootstrapPrimitives.completedStepsKey,
      bootstrapPrimitives.completionStatus,
      bootstrapPrimitives.lastFeedbackStep,
      bootstrapPrimitives.lastFeedbackScore,
      bootstrapPrimitives.lastFeedbackShouldAdvance,
      bootstrapPrimitives.lastFeedbackDigest,
    ]
  )

  const buildClientSnapshot = useCallback((): TutorClientSessionSnapshot => {
    const feedbackSnapshot: Record<number, TutorStepFeedbackSnapshot> = {}
    for (const [key, value] of Object.entries(stepFeedbackRef.current)) {
      feedbackSnapshot[Number(key)] = { ...value }
    }
    return {
      version: 1,
      lessonId,
      updatedAt: Date.now(),
      stepDrafts: { ...stepDraftsRef.current, [currentStepRef.current]: userInput },
      stepFeedback: feedbackSnapshot,
      attemptCountByStep: { ...attemptCountRef.current },
      sessionDifficulty,
      streakCount,
      xpPoints,
      answerHistory,
      furthestStepReached,
    }
  }, [
    lessonId,
    userInput,
    sessionDifficulty,
    streakCount,
    xpPoints,
    answerHistory,
    furthestStepReached,
  ])

  const applyReconciledView = useCallback(
    (view: ReturnType<typeof reconcileTutorSessionView>, options?: { preserveInput?: boolean }) => {
      const step = view.currentStep
      const stepResult = view.stepFeedback[step]
      const mappedFeedback: Record<number, TutorApiResponse> = {}
      for (const [key, value] of Object.entries(view.stepFeedback)) {
        mappedFeedback[Number(key)] = stepFeedbackToApiResponse(value)
      }

      stepDraftsRef.current = view.stepDrafts
      stepFeedbackRef.current = mappedFeedback
      attemptCountRef.current = view.attemptCountByStep
      currentStepRef.current = step

      setCurrentStep(step)
      setFurthestStepReached(view.furthestStepReached)
      setCompletedStepNumbers(view.completedStepNumbers)
      setFlowComplete(view.flowComplete)
      setMasteryScore(view.masteryScore)
      setSessionDifficulty(view.sessionDifficulty)
      setStepDrafts(view.stepDrafts)
      setStepFeedback(mappedFeedback)
      setAttemptCountByStep(view.attemptCountByStep)
      setStreakCount(view.streakCount)
      setXpPoints(view.xpPoints)
      setAnswerHistory(view.answerHistory)

      if (!options?.preserveInput) {
        const draft = view.stepDrafts[step] ?? ""
        setUserInput(draft)
        setAttemptCount(view.attemptCountByStep[step] ?? 0)
        if (stepResult) {
          const api = stepFeedbackToApiResponse(stepResult)
          setLastResult(api)
          setFeedback(api.feedback)
          setHintShown(Boolean(api.hint))
        } else {
          setLastResult(null)
          setFeedback("")
          setHintShown(false)
        }
      }
    },
    []
  )

  const persistClientSnapshotNow = useCallback(() => {
    writeClientSessionSnapshot(buildClientSnapshot())
  }, [buildClientSnapshot])

  const flushSessionToServer = useCallback(async () => {
    persistClientSnapshotNow()
    const step = currentStepRef.current
    await syncTutorProgressStep(lessonId, step, totalSteps)
  }, [lessonId, totalSteps, persistClientSnapshotNow])

  const emitLearningProgress = useCallback(
    (patch: Partial<LessonLearningProgressSnapshot> & { encouragement?: string }) => {
      onLearningProgressChange?.({
        masteryScore: patch.masteryScore ?? masteryScore,
        furthestStepReached: patch.furthestStepReached ?? furthestStepReached,
        totalSteps,
        flowComplete: patch.flowComplete ?? flowComplete,
        completedStepNumbers:
          patch.completedStepNumbers ?? completedStepNumbers,
        encouragement: patch.encouragement,
        lastAnswerStatus: patch.lastAnswerStatus,
      })
    },
    [
      onLearningProgressChange,
      masteryScore,
      furthestStepReached,
      totalSteps,
      flowComplete,
      completedStepNumbers,
    ]
  )

  useImperativeHandle(
    ref,
    () => ({
      flushSession: flushSessionToServer,
      getClientSnapshot: buildClientSnapshot,
    }),
    [flushSessionToServer, buildClientSnapshot]
  )

  useEffect(() => {
    persistClientSnapshotNow()
  }, [
    persistClientSnapshotNow,
    stepDrafts,
    stepFeedback,
    attemptCountByStep,
    sessionDifficulty,
    streakCount,
    xpPoints,
    answerHistory,
    furthestStepReached,
    userInput,
    currentStep,
  ])

  useEffect(() => {
    if (typeof window === "undefined") return
    const onVisibility = () => {
      if (document.visibilityState === "hidden") persistClientSnapshotNow()
    }
    const onPageHide = () => persistClientSnapshotNow()
    document.addEventListener("visibilitychange", onVisibility)
    window.addEventListener("pagehide", onPageHide)
    return () => {
      document.removeEventListener("visibilitychange", onVisibility)
      window.removeEventListener("pagehide", onPageHide)
    }
  }, [persistClientSnapshotNow])

  useEffect(() => {
    if (typeof window === "undefined") return
    const storageKey = `tutor-client-session:v1:${lessonId}`
    const onStorage = (event: StorageEvent) => {
      if (event.key !== storageKey || !event.newValue) return
      const snapshot = readClientSessionSnapshot(lessonId)
      if (!snapshot) return
      const view = reconcileTutorSessionView({
        lessonId,
        totalSteps,
        bootstrap: tutorBootstrapRef.current,
        serverProgress: serverProgressRef.current,
        clientSnapshot: snapshot,
      })
      applyReconciledView(view)
    }
    window.addEventListener("storage", onStorage)
    return () => window.removeEventListener("storage", onStorage)
  }, [lessonId, totalSteps, applyReconciledView])

  useEffect(() => {
    let cancelled = false
    async function hydrateAuthoritativeSession() {
      try {
        const res = await fetch(
          `/api/tutor/session?lessonId=${encodeURIComponent(lessonId)}&maxSteps=${totalSteps}`,
          { method: "GET", cache: "no-store" }
        )
        if (!res.ok) {
          sessionHydratedRef.current = true
          return
        }
        const payload = (await res.json()) as {
          progress?: PersistedTutorProgress | null
          session?: {
            currentStep: number
            masteryScore: number
            completed: boolean
          }
        }
        if (cancelled) return

        const progress =
          payload.progress ??
          (payload.session
            ? {
                current_step: payload.session.currentStep,
                mastery_score: payload.session.masteryScore,
                completed: payload.session.completed,
              }
            : null)
        serverProgressRef.current = progress

        const view = reconcileTutorSessionView({
          lessonId,
          totalSteps,
          bootstrap: tutorBootstrapRef.current,
          serverProgress: progress,
          clientSnapshot: readClientSessionSnapshot(lessonId),
        })
        applyReconciledView(view)
        sessionHydratedRef.current = true
      } catch (error) {
        console.error("[guided-practice] session hydrate failed", error)
        sessionHydratedRef.current = true
      }
    }

    sessionHydratedRef.current = false
    void hydrateAuthoritativeSession()

    const onPageShow = (event: PageTransitionEvent) => {
      if (!event.persisted) return
      void hydrateAuthoritativeSession()
    }
    window.addEventListener("pageshow", onPageShow)

    return () => {
      cancelled = true
      window.removeEventListener("pageshow", onPageShow)
    }
  }, [lessonId, totalSteps, applyReconciledView])

  useEffect(() => {
    if (!flowComplete) return
    let cancelled = false
    async function loadRecommendation() {
      try {
        const res = await fetch(
          `/api/tutor/recommendation?lessonId=${encodeURIComponent(lessonId)}`,
          { method: "GET" }
        )
        if (!res.ok) return
        const payload = (await res.json()) as {
          recommendation?: RecommendationPayload
        }
        if (!payload.recommendation || cancelled) return
        const rec = payload.recommendation
        setRecommendationReason(rec.reason ?? "")
        if (rec.mode === "review") {
          setIsReviewRecommended(true)
          setRecommendedNextLessonHref(window.location.pathname)
          return
        }
        if (rec.mode === "next" && rec.lessonId && nextLessonHref) {
          setIsReviewRecommended(false)
          setRecommendedNextLessonHref(nextLessonHref)
          return
        }
        setIsReviewRecommended(false)
        setRecommendedNextLessonHref(null)
      } catch (error) {
        console.error("[guided-practice] recommendation load failed", error)
      }
    }
    void loadRecommendation()
    return () => {
      cancelled = true
    }
  }, [flowComplete, lessonId, nextLessonHref])

  const applyStepView = useCallback((step: number) => {
    const clamped = clampStep(step, totalSteps)
    setCurrentStep(clamped)
    setUserInput(stepDraftsRef.current[clamped] ?? "")
    const stepResult = stepFeedbackRef.current[clamped] ?? null
    setLastResult(stepResult)
    setFeedback(stepResult?.feedback ?? "")
    setHintShown(Boolean(stepResult?.hint))
    setAttemptCount(attemptCountRef.current[clamped] ?? 0)
  }, [totalSteps])

  useEffect(() => {
    const boot = tutorBootstrapRef.current
    const syncLessonId = lessonIdRef.current
    const syncTotalSteps = totalStepsRef.current
    const lessonChanged = prevLessonIdRef.current !== syncLessonId

    if (lessonChanged) {
      serverProgressRef.current = null
      sessionHydratedRef.current = false
      prevLessonIdRef.current = syncLessonId
      writeClientSessionSnapshot(emptyClientSnapshot(syncLessonId))
    }

    const view = reconcileTutorSessionView({
      lessonId: syncLessonId,
      totalSteps: syncTotalSteps,
      bootstrap: boot,
      serverProgress: serverProgressRef.current,
      clientSnapshot: lessonChanged
        ? emptyClientSnapshot(syncLessonId)
        : readClientSessionSnapshot(syncLessonId),
    })

    if (lessonChanged || !sessionHydratedRef.current) {
      applyReconciledView(view)
    } else {
      setFurthestStepReached(view.furthestStepReached)
      setCompletedStepNumbers(view.completedStepNumbers)
      setFlowComplete(view.flowComplete)
      if (boot.lastFeedback) {
        const s = boot.lastFeedback.step_number
        const result = restoredToResult(boot.lastFeedback)
        stepFeedbackRef.current = { ...stepFeedbackRef.current, [s]: result }
        setStepFeedback((prev) => ({ ...prev, [s]: result }))
        if (currentStepRef.current === s) {
          setLastResult(result)
          setFeedback(result.feedback)
          setHintShown(Boolean(result.hint))
        }
      }
    }
  }, [bootstrapSyncKey, applyReconciledView])

  const stepDef = steps.find((s) => s.stepNumber === currentStep)

  useEffect(() => {
    setLastSubmittedAnswer(null)
    setStepStartedAt(Date.now())
  }, [currentStep])

  const progressPercent =
    totalSteps > 0
      ? (Math.min(furthestStepReached, totalSteps) / totalSteps) * 100
      : 0
  const completionPercent = Math.round(progressPercent)

  async function transitionToStep(nextStep: number): Promise<void> {
    setIsStepTransitioning(true)
    setLastSubmittedAnswer(null)
    await new Promise((resolve) =>
      setTimeout(
        resolve,
        Math.round((GUIDED_STEP_EXIT_DURATION_S + GUIDED_STEP_ENTER_DELAY_S) * 1000)
      )
    )
    applyStepView(nextStep)
    setIsStepTransitioning(false)
  }

  const isStepDone = useCallback(
    (stepNumber: number) => {
      if (flowComplete) return true
      return (
        completedStepNumbers.includes(stepNumber) ||
        stepNumber < furthestStepReached
      )
    },
    [flowComplete, completedStepNumbers, furthestStepReached]
  )
  const conceptsLearned = useMemo(() => {
    const raw = steps.flatMap((step) => step.keyConcepts ?? [step.title])
    return Array.from(new Set(raw.map((item) => item.trim()).filter(Boolean)))
  }, [steps])
  const weakAreas = useMemo(() => {
    const weak = answerHistory
      .filter((entry) => entry.status === "wrong" || entry.status === "partial")
      .map((entry) => entry.stepTitle.trim())
      .filter(Boolean)
    return Array.from(new Set(weak))
  }, [answerHistory])

  const scheduleServerStepSync = useCallback(
    (stepNumber: number) => {
      if (flowComplete) return
      if (stepSyncTimerRef.current) clearTimeout(stepSyncTimerRef.current)
      stepSyncTimerRef.current = setTimeout(() => {
        void fetch("/api/tutor/session", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            lessonId,
            currentStep: stepNumber,
            maxSteps: totalSteps,
          }),
        })
          .then(async (res) => {
            if (!res.ok) return
            const payload = (await res.json()) as {
              progress?: PersistedTutorProgress | null
            }
            if (payload.progress) serverProgressRef.current = payload.progress
          })
          .catch((error) => {
            console.error("[guided-practice] step sync failed", error)
          })
      }, 400)
    },
    [flowComplete, lessonId, totalSteps]
  )

  const selectStep = useCallback(
    (stepNumber: number) => {
      if (embeddedFlow) return
      const next = clampStep(stepNumber, totalSteps)
      if (next === currentStepRef.current) return

      const updatedDrafts = {
        ...stepDraftsRef.current,
        [currentStepRef.current]: userInput,
      }
      stepDraftsRef.current = updatedDrafts
      setStepDrafts(updatedDrafts)
      applyStepView(next)
      setFeedbackOpen(false)
      scheduleServerStepSync(next)
      persistClientSnapshotNow()
    },
    [embeddedFlow, userInput, applyStepView, scheduleServerStepSync, persistClientSnapshotNow]
  )

  const handleDraftChange = useCallback(
    (value: string) => {
      setUserInput(value)
      const step = currentStepRef.current
      const updatedDrafts = { ...stepDraftsRef.current, [step]: value }
      stepDraftsRef.current = updatedDrafts
      setStepDrafts(updatedDrafts)
      if (draftSaveTimerRef.current) clearTimeout(draftSaveTimerRef.current)
      draftSaveTimerRef.current = setTimeout(() => {
        writeClientSessionSnapshot({
          ...buildClientSnapshot(),
          stepDrafts: updatedDrafts,
        })
      }, 250)
    },
    [buildClientSnapshot]
  )

  function recordAnalyticsAfterSubmit(
    submittedStep: number,
    shouldAdvance: boolean,
    nextStep: number
  ) {
    if (shouldAdvance) {
      setCompletedStepNumbers((prev) =>
        prev.includes(submittedStep)
          ? prev
          : [...prev, submittedStep].sort((a, b) => a - b)
      )
      setFurthestStepReached((f) =>
        Math.min(totalSteps, Math.max(f, nextStep))
      )
      if (embeddedFlow) {
        window.setTimeout(
          () => embeddedFlow.onAdvance(),
          Math.round((GUIDED_STEP_EXIT_DURATION_S + 0.12) * 1000)
        )
      } else if (nextStep <= totalSteps && nextStep > submittedStep) {
        void transitionToStep(nextStep)
      }
    }
  }

  useEffect(() => {
    const lock = embeddedFlow?.lockToStepNumber
    if (!lock || lock === currentStepRef.current) return
    applyStepView(lock)
  }, [embeddedFlow?.lockToStepNumber, applyStepView])

  function closeFeedbackPanel() {
    setFeedbackOpen(false)
  }

  // DO NOT DUPLICATE LOGIC HERE:
  // Evaluation, hints, concept tracking, and adaptive difficulty are centralized in
  // lib/tutor/session-engine.ts and exposed via /api/tutor/session.

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const text = userInput.trim()
    const submittedStep = currentStepRef.current
    if (!text || isSubmitting || flowComplete || submitInFlightRef.current) return

    const now = Date.now()
    if (now - lastSubmitAtRef.current < 300) return
    lastSubmitAtRef.current = now

    if (!guidedHasContent) {
      notify.error("AI tutor", "No guided practice available for this lesson.")
      return
    }

    submitInFlightRef.current = true
    const submitStartedAt = Date.now()
    setThinkingMessage(pickTutorThinkingMessage(text.slice(0, 32)))
    setIsSubmitting(true)
    setSubmitError(null)
    setLastResult(null)
    setFeedbackOpen(true)
    setLastSubmittedAnswer(text)

    try {
      const step = steps.find((item) => item.stepNumber === submittedStep)
      if (!step) {
        const msg = "This step is no longer available. Refresh the page and try again."
        setSubmitError(msg)
        notify.error("Guided practice", msg)
        return
      }
      const nextAttempt = (attemptCountRef.current[submittedStep] ?? 0) + 1
      const updatedAttemptMap = {
        ...attemptCountRef.current,
        [submittedStep]: nextAttempt,
      }
      attemptCountRef.current = updatedAttemptMap
      setAttemptCountByStep(updatedAttemptMap)
      setAttemptCount(nextAttempt)

      const responseSpeedMs = Date.now() - stepStartedAt
      const sessionRes = await fetch("/api/tutor/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lessonId,
          maxSteps: totalSteps,
          userAnswer: text,
          attemptCount: nextAttempt,
          responseSpeedMs,
          sessionDifficulty,
          recentFeedbacks: answerHistory.slice(-4).map((entry) => entry.feedback),
          step: {
            stepNumber: step.stepNumber,
            title: step.title,
            objective: step.objective,
            bodyMarkdown: step.bodyMarkdown,
            mode: step.mode,
            estimatedDifficulty: step.estimatedDifficulty,
          },
        }),
      })
      if (!sessionRes.ok) {
        const msg =
          sessionRes.status >= 500
            ? "The tutor service is temporarily unavailable. Please try again shortly."
            : "We couldn't evaluate your answer. Check your connection and try again."
        setSubmitError(msg)
        notify.error("Guided practice", msg)
        return
      }
      let sessionPayload: {
        ui?: TutorApiResponse & { status: "correct" | "partial" | "wrong" }
        nextDifficulty?: SessionDifficulty
        progress?: PersistedTutorProgress | null
      }
      try {
        sessionPayload = await sessionRes.json()
      } catch {
        const msg =
          "Received an unexpected response from the tutor. Please try submitting again."
        setSubmitError(msg)
        notify.error("Guided practice", msg)
        return
      }
      if (!sessionPayload?.ui?.feedback) {
        const msg =
          "Tutor feedback was empty. Please try again — your answer was not graded."
        setSubmitError(msg)
        notify.error("Guided practice", msg)
        return
      }
      const engineStatus = sessionPayload.ui.status
      const result: TutorApiResponse = {
        feedback: sessionPayload.ui.feedback,
        evaluation: sessionPayload.ui.evaluation,
        score: sessionPayload.ui.score,
        current_step: sessionPayload.ui.current_step,
        next_step: sessionPayload.ui.next_step,
        next_step_label: sessionPayload.ui.next_step_label,
        should_advance: sessionPayload.ui.should_advance,
        hint: sessionPayload.ui.hint,
        evaluation_source: sessionPayload.ui.evaluation_source,
        status: engineStatus,
        encouragement: sessionPayload.ui.encouragement,
        attempt_count: sessionPayload.ui.attempt_count,
      }

      const clearedDrafts = { ...stepDraftsRef.current, [submittedStep]: "" }
      const updatedFeedback = {
        ...stepFeedbackRef.current,
        [submittedStep]: result,
      }
      stepDraftsRef.current = clearedDrafts
      stepFeedbackRef.current = updatedFeedback
      setStepDrafts(clearedDrafts)
      setStepFeedback(updatedFeedback)
      setUserInput("")
      setFeedback(result.feedback)
      setHintShown(Boolean(result.hint))
      setAnswerHistory((prev) => [
        ...prev,
        {
          stepNumber: submittedStep,
          stepTitle: step.title,
          answer: text,
          feedback: result.feedback,
          status: engineStatus,
          timestamp: Date.now(),
        },
      ])

      let encouragementText: string | undefined
      const recent = recentTutorPhrasesRef.current
      // Cosmetic engagement only — not tutor evaluation logic.
      if (engineStatus === "correct") {
        const nextStreak = streakCount + 1
        setStreakCount(nextStreak)
        const streakBonus = nextStreak >= 3 ? 5 : 0
        setXpPoints((prev) => prev + 10 + streakBonus)
        encouragementText =
          nextStreak >= 3
            ? pickEncouragementUnique(
                { kind: "streak", streak: nextStreak },
                recent
              )
            : pickEncouragementUnique(
                { kind: "correct", streak: nextStreak },
                recent
              )
        setEncouragement(encouragementText)
      } else if (engineStatus === "partial") {
        setStreakCount(0)
        encouragementText = pickEncouragementUnique({ kind: "partial" }, recent)
        setEncouragement(encouragementText)
      } else {
        setStreakCount(0)
      }

      setSessionDifficulty(sessionPayload.nextDifficulty ?? sessionDifficulty)
      recordAnalyticsAfterSubmit(
        submittedStep,
        result.should_advance,
        result.next_step
      )
      let nextMastery = masteryScore
      let nextFurthest = furthestStepReached
      let nextFlowComplete: boolean = flowComplete
      let nextCompletedSteps = completedStepNumbers

      if (sessionPayload.progress) {
        serverProgressRef.current = {
          current_step: sessionPayload.progress.current_step,
          mastery_score: sessionPayload.progress.mastery_score ?? 0,
          completed: sessionPayload.progress.completed === true,
        }
        nextMastery = sessionPayload.progress.mastery_score ?? 0
        setMasteryScore(nextMastery)
        if (sessionPayload.progress.completed) {
          nextFlowComplete = true
          nextFurthest = totalSteps
          setFlowComplete(true)
          setFurthestStepReached(totalSteps)
        }
        if (
          !sessionPayload.progress.completed &&
          result.should_advance &&
          result.next_step >= totalSteps
        ) {
          notify.info(
            "Almost there",
            `Reach ${LESSON_MASTERY_PASS_THRESHOLD}% mastery to complete this lesson.`
          )
        }
      }

      if (result.should_advance) {
        nextFurthest = Math.min(
          totalSteps,
          Math.max(nextFurthest, result.next_step)
        )
        setFurthestStepReached((f) => Math.max(f, nextFurthest))
        if (!encouragementText) {
          encouragementText = pickEncouragementUnique({ kind: "advance" }, recent)
          setEncouragement(encouragementText)
        }
        if (result.should_advance && engineStatus === "correct") {
          nextCompletedSteps = Array.from(
            new Set([...nextCompletedSteps, submittedStep])
          )
          setCompletedStepNumbers(nextCompletedSteps)
        }
      }

      emitLearningProgress({
        masteryScore: nextMastery,
        furthestStepReached: nextFurthest,
        flowComplete: nextFlowComplete,
        completedStepNumbers: nextCompletedSteps,
        encouragement: encouragementText,
        lastAnswerStatus: engineStatus,
      })

      persistClientSnapshotNow()

      await waitForTutorReveal(submitStartedAt)

      const presentationEncouragement = encouragementText ?? result.encouragement
      setLastResult({
        ...result,
        encouragement: presentationEncouragement,
      })

      const trackPhrase = (phrase: string | undefined) => {
        if (!phrase?.trim()) return
        const next = [...recentTutorPhrasesRef.current, phrase.trim()].slice(-8)
        recentTutorPhrasesRef.current = next
      }
      trackPhrase(encouragementText)
      const uiPreview = buildTutorUIState(
        {
          status: engineStatus,
          feedback: result.feedback,
          evaluation: result.evaluation,
          hint: result.hint,
          shouldAdvance: result.should_advance,
          nextStepLabel: result.next_step_label,
          attemptCount: result.attempt_count ?? nextAttempt,
          encouragement: presentationEncouragement,
        },
        { recentPhrases: recentTutorPhrasesRef.current }
      )
      trackPhrase(uiPreview.headline)
      trackPhrase(uiPreview.encouragement)

      if (result.should_advance) {
        notify.success("Nice work", "When you're ready, continue to the next part.")
      } else if (engineStatus === "correct") {
        notify.success("Got it", "Your answer looks good — check the note below.")
      } else {
        notify.info(
          "Let's refine this",
          "Read the tutor note and try a small revision."
        )
      }
    } catch (engineErr) {
      console.error("[guided-practice] evaluation error", engineErr)
      const detail =
        engineErr instanceof Error ? engineErr.message : "Evaluation error"
      const msg = `${detail}. Try again in a moment.`
      setSubmitError(msg)
      notify.error("Guided practice", msg)
    } finally {
      submitInFlightRef.current = false
      setIsSubmitting(false)
    }
  }

  const feedbackPresentation = lastResult
    ? {
        status: inferTutorStatusFromPayload(lastResult),
        feedback: lastResult.feedback,
        evaluation: lastResult.evaluation,
        hint: hintShown ? lastResult.hint : undefined,
        shouldAdvance: lastResult.should_advance,
        nextStepLabel: lastResult.next_step_label,
        score: lastResult.score,
        attemptCount: lastResult.attempt_count ?? attemptCount,
        encouragement: lastResult.encouragement,
        question: stepDef ? resolveTutorStepQuestion(stepDef) : undefined,
        isFinalStep:
          lastResult.should_advance && lastResult.next_step >= totalSteps,
      }
    : null

  const feedbackBody =
    feedbackPresentation && (
      <div className="pb-4">
        <TutorFeedbackPanel
          presentation={feedbackPresentation}
          score={feedbackPresentation.score}
          recentPhrases={recentTutorPhrasesRef.current}
        />
      </div>
    )

  if (!guidedHasContent || totalSteps === 0) {
    return (
      <LessonEmptyState
        className={className}
        message="No guided practice available for this lesson"
        description="This lesson does not have practice steps yet. Return to the course or try another lesson."
      />
    )
  }

  const answerPlaceholder = stepDef
    ? getAnswerPlaceholder(stepDef)
    : "Type your response…"

  const canSubmit =
    !isSubmitting && !flowComplete && userInput.trim().length > 0

  const toggleFocusMode = () => onIsFocusModeChange?.(!isFocusMode)

  const focusModeToggleButton = hideFocusModeToggle ? null : (
    <Button
      type="button"
      variant={isFocusMode ? "default" : "outline"}
      size="sm"
      className="shrink-0 gap-1.5"
      onClick={toggleFocusMode}
      aria-pressed={isFocusMode}
      aria-label={isFocusMode ? "Exit focus mode" : "Enter focus mode"}
    >
      {isFocusMode ? (
        <Minimize2 className="h-4 w-4" />
      ) : (
        <Maximize2 className="h-4 w-4" />
      )}
      <span className={cn(isFocusMode && "hidden sm:inline")}>
        {isFocusMode ? "Exit focus" : "Focus mode"}
      </span>
    </Button>
  )

  const stepNav = suppressSessionChrome ? null : (
    <StepNav
      steps={steps}
      currentStep={currentStep}
      flowComplete={flowComplete}
      isFocusMode={isFocusMode}
      isStepDone={isStepDone}
      onSelect={selectStep}
    />
  )

  const showSessionHeader = !suppressSessionChrome

  return (
    <div
      className={cn(
        "flex min-h-0 flex-1 flex-col overflow-hidden bg-background",
        isFocusMode && "h-full min-h-0",
        suppressSessionChrome && "overflow-visible",
        className
      )}
    >
      {showSessionHeader && isFocusMode ? (
        <div
          className="sticky top-0 z-30 shrink-0 border-b border-border/60 bg-background/95 shadow-sm backdrop-blur-md supports-[backdrop-filter]:bg-background/80"
          role="banner"
        >
          <div className="mx-auto flex w-full max-w-3xl flex-col gap-2 px-3 py-2 sm:px-4 md:px-6">
            <div className="flex items-center justify-between gap-3">
              <p className="truncate text-sm font-semibold">{lessonTitle}</p>
              <Badge variant="outline">
                Step {currentStep}/{Math.max(1, totalSteps)}
              </Badge>
            </div>
            <div className="min-w-0">{stepNav}</div>
            <AnimatedLessonProgress
              value={progressPercent}
              complete={flowComplete}
            />
          </div>
        </div>
      ) : showSessionHeader ? (
        <header className="shrink-0 border-b border-border/60 bg-muted/20 px-4 py-2 md:px-6">
          <div className="mx-auto flex w-full max-w-2xl flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0 space-y-0.5">
                <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                  Guided lesson
                </p>
                <p className="truncate text-sm font-semibold text-foreground">
                  {lessonTitle}
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="gap-1.5 shrink-0"
                disabled={!lastResult && !isSubmitting}
                onClick={() => setFeedbackOpen(true)}
              >
                <PanelRightOpen className="h-4 w-4" />
                <span className="hidden sm:inline">Feedback</span>
              </Button>
            </div>
            <div className="flex items-center gap-2">
              <div className="min-w-0 flex-1">{stepNav}</div>
              {focusModeToggleButton}
            </div>
            <AnimatedLessonProgress
              value={progressPercent}
              complete={flowComplete}
            />
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <Badge variant="outline">Streak: {streakCount}</Badge>
              <Badge variant="outline">XP: {xpPoints}</Badge>
              <span>Completion: {completionPercent}%</span>
              {encouragement ? <span className="text-primary">{encouragement}</span> : null}
            </div>
          </div>
        </header>
      ) : null}

      <div
        className={cn(
          "flex min-h-0 flex-1 flex-col overflow-hidden",
          suppressSessionChrome && "overflow-visible"
        )}
      >
        <div
          className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain"
          role="tabpanel"
          id={`guided-step-panel-${currentStep}`}
        >
          <div
            className={cn(
              "mx-auto w-full px-4 md:px-6 py-4",
              isFocusMode ? "max-w-3xl py-5 md:py-6" : "max-w-2xl"
            )}
          >
            {flowComplete && !suppressSessionChrome ? (
              <Card className="border-primary/30 bg-primary/5">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <CheckCircle2 className="h-5 w-5 text-green-600" />
                    Lesson completed
                  </CardTitle>
                  <CardDescription>
                    You completed all guided steps and reached mastery.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4 text-sm">
                  <p className="text-muted-foreground">
                    Score: {masteryScore}% (threshold {LESSON_MASTERY_PASS_THRESHOLD}%)
                  </p>
                  <div>
                    <p className="font-medium">Concepts learned</p>
                    <ul className="mt-1 list-disc pl-5 text-muted-foreground">
                      {conceptsLearned.slice(0, 6).map((concept) => (
                        <li key={concept}>{concept}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <p className="font-medium">Weak areas</p>
                    {weakAreas.length > 0 ? (
                      <ul className="mt-1 list-disc pl-5 text-muted-foreground">
                        {weakAreas.slice(0, 5).map((area) => (
                          <li key={area}>{area}</li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-muted-foreground">No major weak areas detected.</p>
                    )}
                  </div>
                  {recommendationReason ? (
                    <p className="text-xs text-muted-foreground">{recommendationReason}</p>
                  ) : null}
                  {recommendedNextLessonHref ? (
                    <Button asChild>
                      <Link href={recommendedNextLessonHref}>
                        {isReviewRecommended ? "Review Lesson" : "Next Lesson"}
                      </Link>
                    </Button>
                  ) : null}
                </CardContent>
              </Card>
            ) : (
            <div className="space-y-2">
              {!isFocusMode ? (
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="outline" className="gap-1 font-normal">
                    <Sparkles className="h-3 w-3" />
                    {stepDef?.title ?? `Step ${currentStep}`}
                  </Badge>
                  {flowComplete && (
                    <Badge className="bg-green-600 hover:bg-green-600">
                      Completed
                    </Badge>
                  )}
                </div>
              ) : null}
              {stepDef?.objective && !isFocusMode ? (
                <p
                  className={cn(
                    "leading-relaxed text-muted-foreground",
                    isFocusMode ? "text-sm md:text-base" : "text-sm"
                  )}
                >
                  {stepDef.objective}
                </p>
              ) : null}
            </div>
            )}

            {!flowComplete ? (
            <AnimatePresence mode="wait" initial={false}>
              {stepDef ? (
                <motion.div
                  key={`guided-step-${stepDef.stepNumber}`}
                  initial={getPremiumFadeUpVariants({ delay: GUIDED_STEP_ENTER_DELAY_S }).initial}
                  animate={getPremiumFadeUpVariants({ delay: GUIDED_STEP_ENTER_DELAY_S }).animate}
                  exit={getPremiumFadeUpVariants().exit}
                  className={guidedStepContentClassName}
                >
                  <GuidedStepPanel
                    step={stepDef}
                    practiceQuestionsError={practiceQuestionsError}
                  />
                </motion.div>
              ) : (
                <div
                  className={cn(
                    guidedStepContentClassName,
                    ds.surface.calloutDashed,
                    ds.learning.panelPad
                  )}
                >
                  <p className={ds.typography.description}>
                    This step could not be loaded. Refresh the page or use the step tabs to pick another section.
                  </p>
                </div>
              )}
            </AnimatePresence>
            ) : null}

            {answerHistory.length > 0 && !flowComplete && !isFocusMode ? (
              <details className="mt-4 rounded-lg border bg-muted/20 px-3 py-2">
                <summary className="cursor-pointer list-none text-sm font-medium flex items-center gap-1.5">
                  <ChevronDown className="h-4 w-4" />
                  Previous answers ({answerHistory.length})
                </summary>
                <div className="mt-3 space-y-2">
                  {answerHistory.map((entry) => (
                    <div
                      key={`${entry.stepNumber}-${entry.timestamp}`}
                      className="rounded-md border bg-background/80 p-3 text-sm"
                    >
                      <p className="font-medium">
                        Step {entry.stepNumber}: {entry.stepTitle}
                      </p>
                      <p className="mt-1 text-muted-foreground line-clamp-2">{entry.answer}</p>
                    </div>
                  ))}
                </div>
              </details>
            ) : null}

          </div>
        </div>

        {(isFocusMode || suppressSessionChrome) &&
        (isSubmitting || lastResult || lastSubmittedAnswer) ? (
          <div
            className="shrink-0 border-t border-border/60 bg-muted/20 px-4 py-4 md:px-6 max-h-[min(48vh,380px)] overflow-y-auto overscroll-contain"
            style={{ minHeight: "9.5rem" }}
          >
            <div className={cn("mx-auto w-full", isFocusMode ? "max-w-3xl" : "max-w-2xl")}>
              <AnimatePresence mode="wait" initial={false}>
                {isSubmitting ? (
                  <TutorThinkingIndicator
                    key="tutor-thinking"
                    message={thinkingMessage || "Reading your answer…"}
                  />
                ) : submitError ? (
                  <TutorFeedbackError
                    key="tutor-submit-error-inline"
                    message={submitError}
                    onDismiss={() => setSubmitError(null)}
                  />
                ) : feedbackPresentation ? (
                  <motion.div
                    key={`tutor-feedback-${currentStep}-${lastResult?.score}`}
                    initial={getPremiumFadeUpVariants().initial}
                    animate={getPremiumFadeUpVariants().animate}
                    exit={getPremiumFadeUpVariants().exit}
                    className="space-y-3"
                  >
                    <TutorCoachThread
                      userAnswer={lastSubmittedAnswer ?? undefined}
                      presentation={feedbackPresentation}
                      score={feedbackPresentation.score}
                      recentPhrases={recentTutorPhrasesRef.current}
                    />
                    {!suppressSessionChrome ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        onClick={() => setFeedbackOpen(true)}
                      >
                        View full feedback
                      </Button>
                    ) : null}
                  </motion.div>
                ) : lastSubmittedAnswer ? (
                  <TutorFeedbackError
                    key="tutor-empty-feedback-inline"
                    onDismiss={() => {
                      setSubmitError(null)
                      setLastSubmittedAnswer(null)
                    }}
                  />
                ) : null}
              </AnimatePresence>
            </div>
          </div>
        ) : null}

        {!flowComplete ? (
        <footer
          className={cn(
            "shrink-0 border-t border-border/60 bg-background px-4 py-3 md:px-6",
            isFocusMode && "shadow-[0_-4px_24px_-8px_rgba(0,0,0,0.12)]"
          )}
        >
          <form
            onSubmit={handleSubmit}
            className={cn(
              "mx-auto flex w-full flex-col gap-2",
              isFocusMode ? "max-w-3xl" : "max-w-2xl"
            )}
          >
            <label
              htmlFor={`tutor-input-${lessonId}`}
              className="text-sm font-medium"
            >
              Your answer
            </label>
            <Textarea
              id={`tutor-input-${lessonId}`}
              value={userInput}
              onChange={(e) => handleDraftChange(e.target.value)}
              placeholder={
                flowComplete ? "Guided path finished." : answerPlaceholder
              }
              readOnly={false}
              disabled={isSubmitting || flowComplete}
              rows={isFocusMode ? 4 : 4}
              className={cn(
                "resize-none text-sm leading-relaxed min-h-[5rem]",
                isFocusMode && "min-h-[5.5rem] text-base"
              )}
            />
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="submit"
                size="sm"
                disabled={!canSubmit}
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Checking…
                  </>
                ) : (
                  <>
                    <Send className="mr-2 h-4 w-4" />
                    Submit answer
                  </>
                )}
              </Button>
              {!suppressSessionChrome ? (
              <p className="text-xs text-muted-foreground">
                Attempts on this step: {attemptCount}.{" "}
                Mastery score: {masteryScore}.{" "}
                Difficulty: {sessionDifficulty}.{" "}
                Streak: {streakCount}. XP: {xpPoints}. Completion: {completionPercent}%.{" "}
                {isStepTransitioning ? "Loading next step… " : ""}
                {!isFocusMode ? "Feedback opens in the side panel." : ""}
              </p>
              ) : (
              <p className="text-xs text-muted-foreground">
                Attempts on this step: {attemptCount}.
                {isStepTransitioning ? " Loading…" : ""}
              </p>
              )}
            </div>
          </form>
        </footer>
        ) : null}
      </div>

      <Sheet open={feedbackOpen} onOpenChange={setFeedbackOpen}>
        <SheetContent
          side="right"
          className={cn(
            "flex w-full flex-col gap-0 border-l p-0 sm:max-w-xl",
            "h-[100dvh] max-h-[100dvh]",
            isFocusMode && "z-[60]"
          )}
        >
          <SheetHeader className="border-b border-border/60 px-4 py-4 text-left sm:px-6">
            <SheetTitle className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-primary" />
              Tutor feedback
            </SheetTitle>
            <SheetDescription>
              Review feedback for this section. Use the step tabs in the header
              to switch without leaving focus mode.
            </SheetDescription>
          </SheetHeader>

          <ScrollArea className="min-h-0 flex-1 px-4 sm:px-6">
            {isSubmitting ? (
              <div className="flex flex-col items-center justify-center gap-3 py-16 text-center text-sm text-muted-foreground">
                <Loader2 className="h-10 w-10 animate-spin opacity-70" />
                Reviewing your answer…
              </div>
            ) : submitError ? (
              <div className="py-6">
                <TutorFeedbackError
                  message={submitError}
                  onDismiss={() => setSubmitError(null)}
                />
              </div>
            ) : lastResult ? (
              feedbackBody
            ) : lastSubmittedAnswer ? (
              <div className="py-6">
                <TutorFeedbackError
                  onDismiss={() => {
                    setSubmitError(null)
                    setLastSubmittedAnswer(null)
                  }}
                />
              </div>
            ) : (
              <div className="py-12 text-center text-sm text-muted-foreground">
                Submit your answer to see tutor feedback for this section.
              </div>
            )}
          </ScrollArea>

          <SheetFooter className="border-t border-border/60 bg-background px-4 py-4 sm:px-6">
            <Button
              type="button"
              className="w-full"
              variant="default"
              onClick={closeFeedbackPanel}
            >
              Continue studying
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>
    </div>
  )
})

LessonAiLearningMode.displayName = "LessonAiLearningMode"
