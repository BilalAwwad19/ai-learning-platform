import type { SupabaseClient } from '@supabase/supabase-js'
import { fetchCourseWithCurriculum } from '@/lib/courses'
import { getCourseLessons } from '@/lib/routes'
import type { CourseCompletionStatus, CourseWithModules } from '@/lib/types'

const MESSAGES = {
  lessons: 'You must complete all lessons before finishing this course',
  finalProject: 'Final project must be submitted before completion',
  previousCourse: 'You must complete the previous course first',
} as const

function lessonsComplete(course: CourseWithModules): {
  allLessonsCompleted: boolean
  completedLessons: number
  totalLessons: number
} {
  const lessons = getCourseLessons(course)
  const totalLessons = lessons.length
  const completedLessons = lessons.filter((l) => l.completed).length
  return {
    allLessonsCompleted: totalLessons > 0 && completedLessons === totalLessons,
    completedLessons,
    totalLessons,
  }
}

async function hasFinalProjectSubmission(
  supabase: SupabaseClient,
  userId: string,
  courseId: string
): Promise<boolean> {
  const { data, error } = await supabase
    .from('project_submissions')
    .select('id')
    .eq('user_id', userId)
    .eq('course_id', courseId)
    .maybeSingle()

  if (error) {
    console.error('[course-completion] final project check:', error.message)
    return false
  }

  return !!data?.id
}

async function fetchOrderedCourses(
  supabase: SupabaseClient
): Promise<{ id: string; title: string; created_at: string }[]> {
  const { data, error } = await supabase
    .from('courses')
    .select('id, title, created_at')
    .order('created_at', { ascending: true })

  if (error) {
    console.error('[course-completion] courses order:', error.message)
    return []
  }

  return data ?? []
}

async function isCourseStrictlyComplete(
  supabase: SupabaseClient,
  userId: string,
  courseId: string
): Promise<boolean> {
  const course = await fetchCourseWithCurriculum(supabase, courseId, {
    userId,
  })
  if (!course) return false

  const status = await evaluateCourseCompletion(supabase, userId, course, {
    skipSequenceCheck: true,
  })
  return status.canComplete
}

async function checkPreviousCourse(
  supabase: SupabaseClient,
  userId: string,
  courseId: string
): Promise<{
  previousCourseCompleted: boolean
  previousCourseId: string | null
  previousCourseTitle: string | null
  sequenceApplies: boolean
}> {
  const ordered = await fetchOrderedCourses(supabase)
  const index = ordered.findIndex((c) => c.id === courseId)

  if (index <= 0) {
    return {
      previousCourseCompleted: true,
      previousCourseId: null,
      previousCourseTitle: null,
      sequenceApplies: ordered.length > 1,
    }
  }

  const previous = ordered[index - 1]
  const completed = await isCourseStrictlyComplete(
    supabase,
    userId,
    previous.id
  )

  return {
    previousCourseCompleted: completed,
    previousCourseId: previous.id,
    previousCourseTitle: previous.title,
    sequenceApplies: true,
  }
}

function resolveBlockMessage(status: Omit<CourseCompletionStatus, 'canComplete' | 'message'>): string | null {
  if (!status.allLessonsCompleted) return MESSAGES.lessons
  if (!status.finalProjectSubmitted) return MESSAGES.finalProject
  if (status.sequenceApplies && !status.previousCourseCompleted) {
    return status.previousCourseTitle
      ? `${MESSAGES.previousCourse} (${status.previousCourseTitle})`
      : MESSAGES.previousCourse
  }
  return null
}

export async function evaluateCourseCompletion(
  supabase: SupabaseClient,
  userId: string,
  course: CourseWithModules,
  options?: { skipSequenceCheck?: boolean }
): Promise<CourseCompletionStatus> {
  const { allLessonsCompleted, completedLessons, totalLessons } =
    lessonsComplete(course)

  const [finalProjectSubmitted, previous] = await Promise.all([
    hasFinalProjectSubmission(supabase, userId, course.id),
    options?.skipSequenceCheck
      ? Promise.resolve({
          previousCourseCompleted: true,
          previousCourseId: null,
          previousCourseTitle: null,
          sequenceApplies: false,
        })
      : checkPreviousCourse(supabase, userId, course.id),
  ])

  const base = {
    allLessonsCompleted,
    finalProjectSubmitted,
    previousCourseCompleted: previous.previousCourseCompleted,
    previousCourseId: previous.previousCourseId,
    previousCourseTitle: previous.previousCourseTitle,
    sequenceApplies: previous.sequenceApplies,
    completedLessons,
    totalLessons,
  }

  const canComplete =
    allLessonsCompleted &&
    finalProjectSubmitted &&
    (!base.sequenceApplies || base.previousCourseCompleted)

  return {
    ...base,
    canComplete,
    message: canComplete ? null : resolveBlockMessage(base),
  }
}

export async function canCompleteCourse(
  supabase: SupabaseClient,
  userId: string,
  courseId: string
): Promise<{
  allowed: boolean
  message: string | null
  status: CourseCompletionStatus | null
}> {
  const course = await fetchCourseWithCurriculum(supabase, courseId, {
    userId,
  })

  if (!course) {
    return {
      allowed: false,
      message: 'Course not found',
      status: null,
    }
  }

  const status = await evaluateCourseCompletion(supabase, userId, course)
  return {
    allowed: status.canComplete,
    message: status.message,
    status,
  }
}

export async function enrichCourseWithCompletion(
  supabase: SupabaseClient,
  userId: string,
  course: CourseWithModules
): Promise<CourseWithModules> {
  const completion = await evaluateCourseCompletion(supabase, userId, course)
  return attachCompletionToCourse(course, completion)
}

export function attachCompletionToCourse(
  course: CourseWithModules,
  completion: CourseCompletionStatus
): CourseWithModules {
  const lessonProgress =
    completion.totalLessons > 0
      ? Math.round(
          (completion.completedLessons / completion.totalLessons) * 100
        )
      : 0

  return {
    ...course,
    completed_lessons: completion.completedLessons,
    total_lessons: completion.totalLessons,
    progress: completion.canComplete ? 100 : lessonProgress,
    lesson_progress: lessonProgress,
    is_course_complete: completion.canComplete,
    completion,
  }
}

export async function enrichCoursesWithCompletion(
  supabase: SupabaseClient,
  userId: string,
  courses: CourseWithModules[]
): Promise<CourseWithModules[]> {
  if (courses.length === 0) return []

  const ordered = await fetchOrderedCourses(supabase)
  const orderIndexByCourse = new Map(
    ordered.map((c, i) => [c.id, i])
  )

  const results: CourseWithModules[] = []

  for (const course of courses) {
    const index = orderIndexByCourse.get(course.id) ?? -1
    let previousCourseCompleted = true
    let previousCourseId: string | null = null
    let previousCourseTitle: string | null = null
    const sequenceApplies = ordered.length > 1 && index > 0

    if (sequenceApplies && index > 0) {
      const prev = ordered[index - 1]
      previousCourseId = prev.id
      previousCourseTitle = prev.title
      const prevEnriched = results.find((c) => c.id === prev.id)
      previousCourseCompleted = prevEnriched
        ? Boolean(prevEnriched.is_course_complete)
        : await isCourseStrictlyComplete(supabase, userId, prev.id)
    }

    const { allLessonsCompleted, completedLessons, totalLessons } =
      lessonsComplete(course)

    const finalProjectSubmitted = await hasFinalProjectSubmission(
      supabase,
      userId,
      course.id
    )

    const completion: CourseCompletionStatus = {
      allLessonsCompleted,
      finalProjectSubmitted,
      previousCourseCompleted,
      previousCourseId,
      previousCourseTitle,
      sequenceApplies,
      completedLessons,
      totalLessons,
      canComplete:
        allLessonsCompleted &&
        finalProjectSubmitted &&
        previousCourseCompleted,
      message: null,
    }

    completion.message = completion.canComplete
      ? null
      : resolveBlockMessage(completion)

    results.push(attachCompletionToCourse(course, completion))
  }

  return results
}
