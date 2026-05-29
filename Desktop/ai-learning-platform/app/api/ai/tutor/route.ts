/**
 * OpenAI structured tutor (legacy). Rule-based guided practice uses POST /api/tutor/session.
 * DO NOT DUPLICATE LOGIC HERE for free-tutor evaluation — see lib/tutor/session-engine.ts.
 */
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { getOpenAiApiKey, isOpenAiConfigured } from '@/lib/server-env'

/** Node.js runtime — full access to process.env and .env.local */
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
import { runStructuredTutorTurn } from '@/lib/ai-tutor/ai-controller'
import { createStructuredTutorOpenAICompleter } from '@/lib/ai-tutor/openai-completer'
import type { TutorStructuredResponse } from '@/lib/ai-tutor/response-schema'
import { getTotalSteps } from '@/lib/ai-tutor/lesson-engine'
import { buildGuidedLessonPlan } from '@/lib/ai-tutor/build-guided-lesson-plan'
import { normalizeLessonDifficulty } from '@/lib/key-term-content'
import { validateSequentialLessonCompletion } from '@/lib/lesson-sequence'
import {
  assertTutorAccess,
  computeCursorAfterTurn,
  computeTutorCursorFromHistory,
  fetchChatHistoryServer,
  fetchLessonCompletedFlag,
  fetchLessonForTutor,
  formatStepLabel,
  historyToTutorTurns,
  insertStructuredTutorAssistantMessage,
  insertStructuredTutorUserMessage,
  markLessonCompletedIfAllowed,
  scorePercentToTen,
} from '@/lib/ai-tutor/tutor-api-server'
import { tutorErrorResponse, TUTOR_ERROR_CODES, type TutorApiErrorJson } from '@/lib/ai-tutor/tutor-http'
import {
  buildTutorUiBootstrap,
  fetchUserLessonState,
  seedUserLessonStateIfMissing,
  touchLessonProgressInProgress,
  upsertUserLessonStateAfterTurn,
} from '@/lib/ai-tutor/user-lesson-state'

export type StructuredTutorApiResponse = {
  feedback: string
  evaluation: string
  score: number
  current_step: number
  next_step: number
  next_step_label: string
  should_advance: boolean
  hint: string
  evaluation_source: 'openai'
}

type TutorRequestBody = {
  userId?: string
  lessonId?: string
  currentStep?: number
  stepNumber?: number
  userInput?: string
}

export async function POST(
  request: NextRequest
): Promise<
  NextResponse<StructuredTutorApiResponse | TutorApiErrorJson>
> {
  try {
    const supabase = await createClient()
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser()

    if (authError || !user) {
      return tutorErrorResponse(
        401,
        TUTOR_ERROR_CODES.UNAUTHENTICATED,
        'Sign in to use the tutor.'
      )
    }

    let body: TutorRequestBody
    try {
      body = await request.json()
    } catch {
      return tutorErrorResponse(
        400,
        TUTOR_ERROR_CODES.BODY_PARSE_FAILED,
        'Request body must be valid JSON.'
      )
    }

    const { userId, lessonId, currentStep, stepNumber: rawStep, userInput } = body
    console.log('[api/ai/tutor] request payload', {
      userId,
      lessonId,
      currentStep,
      stepNumber: rawStep,
      userInputLength: typeof userInput === 'string' ? userInput.length : 0,
    })

    if (!userId || typeof userId !== 'string' || userId.trim() !== user.id) {
      return tutorErrorResponse(
        403,
        TUTOR_ERROR_CODES.USER_ID_MISMATCH,
        'userId must match the authenticated session.'
      )
    }

    if (!lessonId || typeof lessonId !== 'string') {
      return tutorErrorResponse(
        400,
        TUTOR_ERROR_CODES.VALIDATION_FAILED,
        'lessonId is required.'
      )
    }

    const incomingStep =
      typeof currentStep === 'number'
        ? currentStep
        : typeof rawStep === 'number'
          ? rawStep
          : Number.parseInt(String(rawStep), 10)

    const stepNumber = incomingStep

    if (!Number.isFinite(stepNumber) || !Number.isInteger(stepNumber) || stepNumber < 1) {
      return tutorErrorResponse(
        400,
        TUTOR_ERROR_CODES.INVALID_STEP,
        'stepNumber must be a positive integer.'
      )
    }

    const inputText = typeof userInput === 'string' ? userInput.trim() : ''
    if (!inputText) {
      return tutorErrorResponse(
        400,
        TUTOR_ERROR_CODES.VALIDATION_FAILED,
        'userInput is required.'
      )
    }

    const lessonCtx = await fetchLessonForTutor(supabase, lessonId)
    if (!lessonCtx) {
      return tutorErrorResponse(
        404,
        TUTOR_ERROR_CODES.LESSON_NOT_FOUND,
        'Lesson not found.'
      )
    }

    const enrolled = await assertTutorAccess({
      supabase,
      userId: user.id,
      courseId: lessonCtx.course.id,
    })
    if (!enrolled) {
      return tutorErrorResponse(
        403,
        TUTOR_ERROR_CODES.NOT_ENROLLED,
        'You must be enrolled in this course to use the tutor.'
      )
    }

    const { plan: lessonPlan } = buildGuidedLessonPlan({
      lessonId: lessonCtx.lesson.id,
      lessonTitle: lessonCtx.lesson.title,
      moduleTitle: lessonCtx.module.title,
      courseTitle: lessonCtx.course.title,
      sections: lessonCtx.sections,
      lessonDifficulty: normalizeLessonDifficulty(
        lessonCtx.lesson.lesson_difficulty
      ),
    })
    console.log('[api/ai/tutor] guided sections source', {
      lessonId,
      dbGuidedCount: lessonCtx.sections.filter(
        (s) => s.type === 'practice' || s.type === 'quiz'
      ).length,
      tutorStepCount: lessonPlan.steps.length,
    })

    const lessonContent = lessonCtx.groundedPromptText.trim()

    const tutorContext = {
      lessonId: lessonCtx.lesson.id,
      lessonTitle: lessonCtx.lesson.title,
      moduleId: lessonCtx.module.id,
      moduleTitle: lessonCtx.module.title,
      courseId: lessonCtx.course.id,
      courseTitle: lessonCtx.course.title,
      sectionCount: lessonCtx.sections.length,
      sectionTypes: lessonCtx.sections.map((s) => s.type),
      requestedStep: stepNumber,
      userInputLength: inputText.length,
    }
    console.log('[api/ai/tutor] tutor context', tutorContext)

    const totalSteps = getTotalSteps(lessonPlan)
    if (stepNumber > totalSteps) {
      return tutorErrorResponse(
        400,
        TUTOR_ERROR_CODES.INVALID_STEP,
        `stepNumber cannot exceed ${totalSteps}.`
      )
    }

    const [priorMessages, lessonCompleted] = await Promise.all([
      fetchChatHistoryServer(supabase, user.id, lessonId),
      fetchLessonCompletedFlag(supabase, user.id, lessonId),
    ])

    let stateRow = await seedUserLessonStateIfMissing(
      supabase,
      user.id,
      lessonId,
      totalSteps,
      priorMessages
    )
    if (!stateRow) {
      stateRow = await fetchUserLessonState(supabase, user.id, lessonId)
    }

    const bootstrap = buildTutorUiBootstrap(stateRow, priorMessages, totalSteps)

    if (bootstrap.completionStatus === 'completed') {
      return tutorErrorResponse(
        400,
        TUTOR_ERROR_CODES.TUTOR_ALREADY_COMPLETED,
        'Structured tutor path for this lesson is already completed.'
      )
    }

    await touchLessonProgressInProgress(supabase, user.id, lessonId)

    const progressPayload = {
      lessonCompletionPercent: lessonCompleted ? 100 : undefined,
      lastScoreOneToTen:
        typeof stateRow?.last_score === 'number' ? stateRow.last_score : undefined,
    }

    const userInsert = await insertStructuredTutorUserMessage(supabase, {
      userId: user.id,
      lessonId,
      stepNumber,
      message: inputText,
    })
    if (userInsert.error) {
      console.error('[api/ai/tutor] persist user message:', userInsert.error)
      return tutorErrorResponse(
        500,
        TUTOR_ERROR_CODES.PERSIST_USER_MESSAGE_FAILED,
        'Could not save your message. Try again.'
      )
    }

    const openAiKey = getOpenAiApiKey()
    const openAiConfigured = isOpenAiConfigured()

    console.log('OPENAI KEY LOADED:', !!openAiKey)
    console.log('[api/ai/tutor] evaluate', {
      lessonId,
      stepNumber,
      userInputLength: inputText.length,
      totalSteps,
      openAiConfigured,
      openAiKeyLength: openAiKey?.length ?? 0,
    })

    if (!openAiConfigured) {
      return tutorErrorResponse(
        503,
        TUTOR_ERROR_CODES.INTERNAL_ERROR,
        'AI tutor is unavailable: OPENAI_API_KEY is not configured.'
      )
    }

    let gated: TutorStructuredResponse
    let completedStructuredLesson: boolean
    const evaluationSource: StructuredTutorApiResponse['evaluation_source'] = 'openai'

    const completer = createStructuredTutorOpenAICompleter()
    try {
      const turn = await runStructuredTutorTurn(
        {
          userId: user.id,
          lessonId,
          stepNumber,
          userInput: inputText,
          lessonPlan,
          lessonContentExcerpt: lessonContent,
          progress: progressPayload,
          previousInteractions: historyToTutorTurns(priorMessages),
          minScoreToAdvance: 50,
        },
        completer
      )
      gated = turn.response
      completedStructuredLesson = turn.completedStructuredLesson
      console.log('[api/ai/tutor] openai turn ok', {
        score: gated.score,
        should_advance: gated.should_advance,
      })
    } catch (e) {
      const detail =
        e instanceof Error ? e.message : 'The AI tutor could not evaluate your answer.'
      console.error('[api/ai/tutor] model turn failed:', detail, e)
      return tutorErrorResponse(
        502,
        TUTOR_ERROR_CODES.INTERNAL_ERROR,
        `AI tutor evaluation failed: ${detail}`
      )
    }

    const apiShouldAdvance = gated.should_advance || completedStructuredLesson

    const nextStepLabel = completedStructuredLesson
      ? 'complete'
      : gated.should_advance
        ? formatStepLabel(lessonPlan, gated.next_step)
        : formatStepLabel(lessonPlan, stepNumber)

    const nextStepNumber = completedStructuredLesson
      ? totalSteps
      : gated.should_advance
        ? Math.min(gated.next_step, totalSteps)
        : stepNumber

    const cursorAfter = computeCursorAfterTurn({
      stepNumber,
      totalSteps,
      shouldAdvance: gated.should_advance,
      nextStepNumber: gated.next_step,
      completedStructuredLesson,
    })

    const assistantInsert = await insertStructuredTutorAssistantMessage(supabase, {
      userId: user.id,
      lessonId,
      payload: {
        kind: 'structured_tutor_v1',
        step_before: stepNumber,
        cursor_after: cursorAfter,
        feedback: gated.feedback,
        evaluation: gated.evaluation,
        score_0_100: gated.score,
        score_1_10: scorePercentToTen(gated.score),
        next_step_label: nextStepLabel,
        should_advance: apiShouldAdvance,
        hint: gated.hint,
        completed_structured_lesson: completedStructuredLesson,
      },
    })

    if (assistantInsert.error) {
      console.error('[api/ai/tutor] persist assistant:', assistantInsert.error)
      return tutorErrorResponse(
        500,
        TUTOR_ERROR_CODES.PERSIST_ASSISTANT_FAILED,
        'The tutor replied but saving failed. Try again.'
      )
    }

    if (apiShouldAdvance && completedStructuredLesson) {
      const sequential = await validateSequentialLessonCompletion(
        supabase,
        user.id,
        lessonId
      )
      if (sequential.allowed) {
        const marked = await markLessonCompletedIfAllowed(supabase, user.id, lessonId)
        if (marked.error) {
          console.error('[api/ai/tutor] lesson_progress upsert:', marked.error)
        }
      }
    }

    const scoreTen = scorePercentToTen(gated.score)

    const stateUpsert = await upsertUserLessonStateAfterTurn({
      supabase,
      userId: user.id,
      lessonId,
      totalSteps,
      submittedStep: stepNumber,
      shouldAdvance: gated.should_advance,
      completedStructuredLesson,
      scoreOneToTen: scoreTen,
    })
    if (stateUpsert.error) {
      console.error('[api/ai/tutor] user_lesson_state upsert:', stateUpsert.error)
    }

    const payload: StructuredTutorApiResponse = {
      feedback: gated.feedback,
      evaluation: gated.evaluation,
      score: scorePercentToTen(gated.score),
      current_step: stepNumber,
      next_step: nextStepNumber,
      next_step_label: nextStepLabel,
      should_advance: apiShouldAdvance,
      hint: gated.hint ?? '',
      evaluation_source: evaluationSource,
    }

    console.log('[api/ai/tutor] response', {
      status: 200,
      evaluationSource,
      currentStep: payload.current_step,
      nextStep: payload.next_step,
      score: payload.score,
      should_advance: payload.should_advance,
    })

    return NextResponse.json(payload)
  } catch (error) {
    console.error('[api/ai/tutor] unexpected error:', error)
    return tutorErrorResponse(
      500,
      TUTOR_ERROR_CODES.INTERNAL_ERROR,
      'Something went wrong. Try again shortly.'
    )
  }
}
