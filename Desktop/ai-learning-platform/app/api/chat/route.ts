import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { getOpenAiApiKey, getOpenAiModel } from '@/lib/server-env'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
import { fetchLessonForTutor, fetchChatHistoryServer } from '@/lib/ai-tutor/tutor-api-server'
import { buildCurriculumModel } from '@/lib/lesson-concepts'
import { insertChatHistoryServerSide } from '@/lib/chat-server'
import { isUserEnrolled } from '@/lib/enrollments'
import { buildSystemPrompt } from '@/lib/tutor-prompt'
import type {
  ChatMessage,
  ChatRequest,
  ChatResponse,
  LessonChatContext,
} from '@/lib/types'

type ChatRole = 'system' | 'user' | 'assistant'

/**
 * General-purpose lesson assistant (free-form).
 * Requires an authenticated Supabase session, enrollment in the lesson’s course,
 * and uses server-side DB access only — never trust client-only Supabase helpers here.
 */
export async function POST(request: NextRequest): Promise<NextResponse<ChatResponse>> {
  try {
    const supabase = await createClient()
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser()

    if (authError || !user) {
      return NextResponse.json(
        { message: null as unknown as ChatMessage, error: 'Unauthorized' },
        { status: 401 }
      )
    }

    const body: ChatRequest = await request.json()
    const { lesson_id, message, context, conversation_history } = body

    if (!lesson_id || !message?.trim()) {
      return NextResponse.json(
        { message: null as unknown as ChatMessage, error: 'Missing required fields' },
        { status: 400 }
      )
    }

    const lessonCtx = await fetchLessonForTutor(supabase, lesson_id)
    if (!lessonCtx) {
      return NextResponse.json(
        { message: null as unknown as ChatMessage, error: 'Lesson not found' },
        { status: 404 }
      )
    }

    const enrolled = await isUserEnrolled(supabase, user.id, lessonCtx.course.id)
    if (!enrolled) {
      return NextResponse.json(
        { message: null as unknown as ChatMessage, error: 'Not enrolled in this course' },
        { status: 403 }
      )
    }

    const tutorContext = await buildLessonChatContext(
      supabase,
      user.id,
      lessonCtx,
      lesson_id,
      context
    )

    const userInsert = await insertChatHistoryServerSide(supabase, {
      userId: user.id,
      lessonId: lesson_id,
      role: 'user',
      content: message.trim(),
    })
    if (!userInsert.message || userInsert.error) {
      console.error('[api/chat] failed to save user message:', userInsert.error)
      return NextResponse.json(
        { message: null as unknown as ChatMessage, error: 'Failed to save message' },
        { status: 500 }
      )
    }

    let history = conversation_history
    if (!history) {
      const chatHistory = await fetchChatHistoryServer(supabase, user.id, lesson_id)
      history = chatHistory.slice(-10).map((m) => ({
        role: m.role,
        content: m.content,
      }))
    }

    const systemPrompt = buildSystemPrompt(tutorContext, message.trim())
    const messages = [
      { role: 'system' as const, content: systemPrompt },
      ...history.map((m) => ({
        role: m.role as 'user' | 'assistant',
        content: m.content,
      })),
      { role: 'user' as const, content: message.trim() },
    ]

    const aiResult = await callOpenAI(messages)
    if (!aiResult.ok) {
      return NextResponse.json(
        { message: null as unknown as ChatMessage, error: aiResult.error },
        { status: aiResult.status }
      )
    }

    const assistantInsert = await insertChatHistoryServerSide(supabase, {
      userId: user.id,
      lessonId: lesson_id,
      role: 'assistant',
      content: aiResult.content,
    })

    if (!assistantInsert.message || assistantInsert.error) {
      console.error('[api/chat] failed to save assistant message:', assistantInsert.error)
      return NextResponse.json(
        { message: null as unknown as ChatMessage, error: 'Failed to save AI response' },
        { status: 500 }
      )
    }

    return NextResponse.json({ message: assistantInsert.message })
  } catch (error) {
    console.error('Chat API error:', error)
    return NextResponse.json(
      { message: null as unknown as ChatMessage, error: 'Internal server error' },
      { status: 500 }
    )
  }
}

async function buildLessonChatContext(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  lessonCtx: NonNullable<Awaited<ReturnType<typeof fetchLessonForTutor>>>,
  lessonId: string,
  clientContext?: LessonChatContext
): Promise<LessonChatContext> {
  const { data: progressRows } = await supabase
    .from('lesson_progress')
    .select('lesson_id, completed')
    .eq('user_id', userId)

  const courseId = lessonCtx.course.id
  let totalLessons = clientContext?.progress?.total_lessons ?? 0
  let completedLessons = clientContext?.progress?.completed_lessons ?? 0

  const { data: moduleRows } = await supabase
    .from('modules')
    .select('id, lessons(id)')
    .eq('course_id', courseId)

  const lessonIds = (moduleRows ?? []).flatMap((module) => {
    const lessons = Array.isArray((module as { lessons?: unknown }).lessons)
      ? (module as { lessons: Array<{ id?: string }> }).lessons
      : []
    return lessons
      .map((lesson) => lesson.id)
      .filter((id): id is string => typeof id === 'string')
  })

  totalLessons = lessonIds.length
  completedLessons = (progressRows ?? []).filter((progress) => {
    return Boolean(progress.completed) && lessonIds.includes(progress.lesson_id)
  }).length

  const currentLessonCompleted =
    (progressRows ?? []).some(
      (progress) => progress.lesson_id === lessonId && Boolean(progress.completed)
    ) || clientContext?.progress?.current_lesson_completed || false

  const curriculum = buildCurriculumModel(
    lessonCtx.sections,
    lessonCtx.lesson.lesson_difficulty
  )

  return {
    course_title: lessonCtx.course.title ?? clientContext?.course_title,
    module_title: lessonCtx.module.title ?? clientContext?.module_title,
    lesson_title: lessonCtx.lesson.title ?? clientContext?.lesson_title,
    lesson_content: lessonCtx.groundedPromptText,
    allowed_concepts: curriculum.allowedTerms,
    concept_depths: curriculum.effectiveDepthByTerm,
    lesson_difficulty: curriculum.lessonDifficulty,
    progress: {
      completed_lessons: completedLessons,
      total_lessons: totalLessons,
      course_progress:
        totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0,
      current_lesson_completed: currentLessonCompleted,
    },
  }
}

async function callOpenAI(
  messages: Array<{ role: ChatRole; content: string }>
): Promise<
  | { ok: true; content: string }
  | { ok: false; error: string; status: number }
> {
  const apiKey = getOpenAiApiKey()

  if (!apiKey) {
    return {
      ok: false,
      error: 'AI tutor is not configured. Please try again later.',
      status: 503,
    }
  }

  try {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: getOpenAiModel(),
        messages,
        max_tokens: 750,
        temperature: 0.25,
      }),
    })

    if (!response.ok) {
      console.error('OpenAI API error:', await response.text())
      return {
        ok: false,
        error: 'The AI tutor is temporarily unavailable. Please try again.',
        status: 502,
      }
    }

    const data = await response.json()
    const content = data.choices[0]?.message?.content?.trim()
    if (!content) {
      return {
        ok: false,
        error: 'The AI tutor returned an empty response. Please try again.',
        status: 502,
      }
    }

    return { ok: true, content }
  } catch (error) {
    console.error('OpenAI API call failed:', error)
    return {
      ok: false,
      error: 'The AI tutor could not be reached. Please try again.',
      status: 502,
    }
  }
}
