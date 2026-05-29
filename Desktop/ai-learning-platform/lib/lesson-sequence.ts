import type { SupabaseClient } from '@supabase/supabase-js'
import type { CourseWithModules, LessonWithProgress } from '@/lib/types'

export const SEQUENTIAL_LESSON_MESSAGE =
  'You must complete the previous lesson first'

export type LessonSequenceAccess = {
  canMarkComplete: boolean
  isFirstInModule: boolean
  previousLesson: LessonWithProgress | null
  previousCompleted: boolean
  message: string | null
}

function findModuleForLesson(
  course: CourseWithModules,
  lessonId: string
): { moduleId: string; lessons: LessonWithProgress[]; lesson: LessonWithProgress } | null {
  for (const courseModule of course.modules) {
    const lesson = courseModule.lessons.find((l) => l.id === lessonId)
    if (lesson) {
      return {
        moduleId: courseModule.id,
        lessons: courseModule.lessons,
        lesson,
      }
    }
  }
  return null
}

function findPreviousLessonByOrderIndex(
  lessons: LessonWithProgress[],
  currentOrderIndex: number
): LessonWithProgress | null {
  return (
    lessons.find((l) => l.order_index === currentOrderIndex - 1) ?? null
  )
}

export function evaluateLessonSequenceAccess(
  course: CourseWithModules,
  lessonId: string
): LessonSequenceAccess {
  const ctx = findModuleForLesson(course, lessonId)

  if (!ctx) {
    return {
      canMarkComplete: false,
      isFirstInModule: false,
      previousLesson: null,
      previousCompleted: false,
      message: 'Lesson not found',
    }
  }

  const { lesson, lessons } = ctx

  if (lesson.completed) {
    const previousLesson = findPreviousLessonByOrderIndex(
      lessons,
      lesson.order_index
    )
    return {
      canMarkComplete: false,
      isFirstInModule: lesson.order_index <= 1,
      previousLesson,
      previousCompleted: previousLesson?.completed ?? true,
      message: null,
    }
  }

  if (lesson.order_index <= 1) {
    const previousLesson = findPreviousLessonByOrderIndex(
      lessons,
      lesson.order_index
    )
    return {
      canMarkComplete: true,
      isFirstInModule: true,
      previousLesson,
      previousCompleted: previousLesson?.completed ?? true,
      message: null,
    }
  }

  const previousLesson = findPreviousLessonByOrderIndex(
    lessons,
    lesson.order_index
  )

  if (!previousLesson) {
    return {
      canMarkComplete: true,
      isFirstInModule: false,
      previousLesson: null,
      previousCompleted: true,
      message: null,
    }
  }

  const previousCompleted = Boolean(previousLesson.completed)

  return {
    canMarkComplete: previousCompleted,
    isFirstInModule: false,
    previousLesson,
    previousCompleted,
    message: previousCompleted ? null : SEQUENTIAL_LESSON_MESSAGE,
  }
}

export async function validateSequentialLessonCompletion(
  supabase: SupabaseClient,
  userId: string,
  lessonId: string
): Promise<{ allowed: boolean; error?: string }> {
  const { data: lesson, error: lessonError } = await supabase
    .from('lessons')
    .select('id, module_id, order_index')
    .eq('id', lessonId)
    .maybeSingle()

  if (lessonError || !lesson) {
    return { allowed: false, error: 'Lesson not found' }
  }

  const orderIndex =
    typeof lesson.order_index === 'number' ? lesson.order_index : 0

  if (orderIndex <= 1) {
    return { allowed: true }
  }

  const { data: previousLesson, error: prevError } = await supabase
    .from('lessons')
    .select('id')
    .eq('module_id', lesson.module_id)
    .eq('order_index', orderIndex - 1)
    .maybeSingle()

  if (prevError) {
    console.error('[lesson-sequence] previous lesson lookup:', prevError.message)
    return { allowed: false, error: prevError.message }
  }

  if (!previousLesson) {
    return { allowed: true }
  }

  const { data: progress, error: progressError } = await supabase
    .from('lesson_progress')
    .select('completed')
    .eq('user_id', userId)
    .eq('lesson_id', previousLesson.id)
    .maybeSingle()

  if (progressError) {
    console.error('[lesson-sequence] progress lookup:', progressError.message)
    return { allowed: false, error: progressError.message }
  }

  if (!progress?.completed) {
    return { allowed: false, error: SEQUENTIAL_LESSON_MESSAGE }
  }

  return { allowed: true }
}
