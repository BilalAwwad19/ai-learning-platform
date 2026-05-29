import type { SupabaseClient } from '@supabase/supabase-js'
import type { TutorInteractionTurn, TutorLessonPlan } from '@/lib/ai-tutor/types'
import { isUserEnrolled } from '@/lib/enrollments'
import {
  aggregateLessonSectionsForPrompt,
  buildFallbackLessonSections,
  lessonHasGuidedPracticeContent,
} from '@/lib/lesson-sections'
import { fetchLessonSectionsCached } from '@/lib/lesson-sections.server'
import { prepareLessonSections } from '@/lib/lesson-structure'
import type { ChatMessage, LessonSection } from '@/lib/types'

export const STRUCTURED_TUTOR_MESSAGE_KIND = 'structured_tutor_v1' as const

export type StructuredTutorUserPayload = {
  kind: typeof STRUCTURED_TUTOR_MESSAGE_KIND
  stepNumber: number
  message: string
}

export type StructuredTutorAssistantPayload = {
  kind: typeof STRUCTURED_TUTOR_MESSAGE_KIND
  step_before: number
  /** Furthest step reached after this turn (analytics; does not lock navigation) */
  cursor_after: number
  feedback: string
  evaluation: string
  score_0_100: number
  score_1_10: number
  next_step_label: string
  should_advance: boolean
  hint: string
  completed_structured_lesson: boolean
}

type LessonJoinRow = {
  id: string
  title: string
  module_id: string
  lesson_difficulty?: string | null
  modules:
    | {
        id: string
        title: string
        course_id: string
        courses: { id: string; title: string } | { id: string; title: string }[]
      }
    | {
        id: string
        title: string
        course_id: string
        courses: { id: string; title: string } | { id: string; title: string }[]
      }[]
    | null
}

function unwrapRelation<T>(value: T | T[] | null | undefined): T | null {
  if (value == null) return null
  return Array.isArray(value) ? (value[0] ?? null) : value
}

export async function fetchLessonForTutor(
  supabase: SupabaseClient,
  lessonId: string
): Promise<{
  lesson: {
    id: string
    title: string
    module_id: string
    lesson_difficulty: string
  }
  module: { id: string; title: string; course_id: string }
  course: { id: string; title: string }
  sections: LessonSection[]
  groundedPromptText: string
} | null> {
  const { data, error } = await supabase
    .from('lessons')
    .select(
      `
      id,
      title,
      module_id,
      lesson_difficulty,
      modules:module_id (
        id,
        title,
        course_id,
        courses:course_id ( id, title )
      )
    `
    )
    .eq('id', lessonId)
    .maybeSingle()

  if (error || !data) return null

  const row = data as unknown as LessonJoinRow
  const mod = unwrapRelation(row.modules)
  if (!mod) return null
  const course = unwrapRelation(mod.courses)
  if (!course) return null

  let sections = await fetchLessonSectionsCached(supabase, lessonId)
  if (sections.length === 0) {
    sections = buildFallbackLessonSections({
      id: row.id,
      title: row.title,
      moduleTitle: mod.title,
    })
    console.warn('[ai-tutor-api] lesson_sections empty; using generated fallback', {
      lessonId,
      generatedCount: sections.length,
    })
  }
  sections = prepareLessonSections(sections, {
    lessonId: row.id,
    lessonTitle: row.title,
    moduleTitle: mod.title,
  }, {
    lessonDifficulty: row.lesson_difficulty,
  }).sections
  const groundedPromptText = aggregateLessonSectionsForPrompt(sections)

  return {
    lesson: {
      id: row.id,
      title: row.title ?? '',
      module_id: row.module_id,
      lesson_difficulty: String(row.lesson_difficulty ?? 'basic'),
    },
    module: {
      id: mod.id,
      title: mod.title ?? '',
      course_id: mod.course_id,
    },
    course: { id: course.id, title: course.title ?? '' },
    sections,
    groundedPromptText,
  }
}

export { lessonHasGuidedPracticeContent }

export {
  buildDefaultTutorLessonPlan,
  buildGuidedLessonPlan,
} from '@/lib/ai-tutor/build-guided-lesson-plan'

export async function assertTutorAccess(args: {
  supabase: SupabaseClient
  userId: string
  courseId: string
}): Promise<boolean> {
  return isUserEnrolled(args.supabase, args.userId, args.courseId)
}

export async function fetchChatHistoryServer(
  supabase: SupabaseClient,
  userId: string,
  lessonId: string
): Promise<ChatMessage[]> {
  const { data, error } = await supabase
    .from('chat_history')
    .select('id, user_id, lesson_id, role, message, created_at')
    .eq('user_id', userId)
    .eq('lesson_id', lessonId)
    .order('created_at', { ascending: true })

  if (error) {
    console.error('[ai-tutor-api] chat_history select failed:', error.message)
    return []
  }

  return (data ?? []).map((row) => {
    const r = row as {
      id: string
      user_id: string
      lesson_id: string
      role: 'user' | 'assistant'
      message: string
      created_at: string
    }
    return {
      id: r.id,
      user_id: r.user_id,
      lesson_id: r.lesson_id,
      role: r.role,
      // DB column is `message`; internal app/OpenAI shape stays `content`.
      content: r.message ?? '',
      created_at: r.created_at,
    }
  })
}

/**
 * Furthest tutor step reached from structured chat history (analytics only).
 * Starts at 1 when no structured assistant rows exist.
 */
export function computeTutorCursorFromHistory(messages: ChatMessage[]): number {
  let cursor = 1
  for (const m of messages) {
    if (m.role !== 'assistant') continue
    try {
      const p = JSON.parse(m.content) as Partial<StructuredTutorAssistantPayload>
      if (
        p.kind === STRUCTURED_TUTOR_MESSAGE_KIND &&
        typeof p.cursor_after === 'number' &&
        p.cursor_after >= 1
      ) {
        cursor = Math.max(cursor, p.cursor_after)
      }
    } catch {
      /* legacy free-form assistant message */
    }
  }
  return cursor
}

/** Steps where the learner received a passing structured tutor evaluation. */
export function computeCompletedStepsFromHistory(
  messages: ChatMessage[]
): number[] {
  const completed = new Set<number>()
  for (const m of messages) {
    if (m.role !== 'assistant') continue
    try {
      const p = JSON.parse(m.content) as Partial<StructuredTutorAssistantPayload>
      if (
        p.kind === STRUCTURED_TUTOR_MESSAGE_KIND &&
        typeof p.step_before === 'number' &&
        p.step_before >= 1
      ) {
        if (p.should_advance) {
          completed.add(p.step_before)
        }
      }
    } catch {
      /* legacy free-form assistant message */
    }
  }
  return [...completed].sort((a, b) => a - b)
}

export function historyToTutorTurns(messages: ChatMessage[]): TutorInteractionTurn[] {
  const out: TutorInteractionTurn[] = []
  for (const m of messages) {
    if (m.role !== 'user' && m.role !== 'assistant') continue
    try {
      const p = JSON.parse(m.content) as StructuredTutorUserPayload | StructuredTutorAssistantPayload
      if (p.kind === STRUCTURED_TUTOR_MESSAGE_KIND) {
        if (m.role === 'user' && 'message' in p) {
          out.push({
            role: 'user',
            content: `[Step ${p.stepNumber}] ${p.message}`,
          })
          continue
        }
        if (m.role === 'assistant' && 'feedback' in p) {
          out.push({
            role: 'assistant',
            content: `${p.feedback}\n${p.evaluation}`.slice(0, 4000),
          })
          continue
        }
      }
    } catch {
      /* plain text */
    }
    out.push({ role: m.role, content: m.content })
  }
  return out.slice(-16)
}

export function scorePercentToTen(score0to100: number): number {
  const s = Math.min(100, Math.max(0, score0to100))
  return Math.max(1, Math.min(10, Math.ceil(s / 10)))
}

export function formatStepLabel(plan: TutorLessonPlan, stepNumber: number): string {
  const step = plan.steps.find((x) => x.stepNumber === stepNumber)
  if (!step) return `Step ${stepNumber}`
  return `Step ${stepNumber}: ${step.title}`
}

export function computeCursorAfterTurn(args: {
  stepNumber: number
  totalSteps: number
  shouldAdvance: boolean
  nextStepNumber: number
  completedStructuredLesson: boolean
}): number {
  if (args.completedStructuredLesson) return args.totalSteps
  if (args.shouldAdvance) {
    return Math.min(
      Math.max(1, args.nextStepNumber),
      args.totalSteps
    )
  }
  return args.stepNumber
}

export async function fetchLessonCompletedFlag(
  supabase: SupabaseClient,
  userId: string,
  lessonId: string
): Promise<boolean> {
  const { data } = await supabase
    .from('lesson_progress')
    .select('completed')
    .eq('user_id', userId)
    .eq('lesson_id', lessonId)
    .maybeSingle()

  return Boolean(data?.completed)
}

export async function insertStructuredTutorUserMessage(
  supabase: SupabaseClient,
  args: { userId: string; lessonId: string; stepNumber: number; message: string }
): Promise<{ error: Error | null }> {
  const payload: StructuredTutorUserPayload = {
    kind: STRUCTURED_TUTOR_MESSAGE_KIND,
    stepNumber: args.stepNumber,
    message: args.message,
  }
  const { error } = await supabase.from('chat_history').insert({
    user_id: args.userId,
    lesson_id: args.lessonId,
    role: 'user',
    message: JSON.stringify(payload),
  })
  return { error: error ? new Error(error.message) : null }
}

export async function insertStructuredTutorAssistantMessage(
  supabase: SupabaseClient,
  args: {
    userId: string
    lessonId: string
    payload: StructuredTutorAssistantPayload
  }
): Promise<{ error: Error | null }> {
  const { error } = await supabase.from('chat_history').insert({
    user_id: args.userId,
    lesson_id: args.lessonId,
    role: 'assistant',
    message: JSON.stringify(args.payload),
  })
  return { error: error ? new Error(error.message) : null }
}

export async function markLessonCompletedIfAllowed(
  supabase: SupabaseClient,
  userId: string,
  lessonId: string
): Promise<{ error: Error | null }> {
  const { error } = await supabase.from('lesson_progress').upsert(
    {
      user_id: userId,
      lesson_id: lessonId,
      completed: true,
      completed_at: new Date().toISOString(),
    },
    { onConflict: 'user_id,lesson_id' }
  )
  return { error: error ? new Error(error.message) : null }
}