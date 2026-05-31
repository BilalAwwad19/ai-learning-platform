/**
 * SOURCE OF TRUTH — DO NOT DUPLICATE LOGIC
 * Course completion rules, progress %, and enrichment for enrolled courses.
 * UI must consume `CourseCompletionStatus` / `is_course_complete` from server enrichment only.
 */

import type { SupabaseClient } from '@supabase/supabase-js'
import { getFinalProjectLessonId } from '@/lib/final-project-detection'
import { fetchCourseWithCurriculum } from '@/lib/courses'
import { fetchUserProjectSubmission } from '@/lib/final-projects'
import { getCourseLessonsForCompletion } from '@/lib/routes'
import type {
  CourseCompletionStatus,
  CourseWithModules,
  LessonWithProgress,
  ProjectSubmission,
} from '@/lib/types'

export const PASSING_GRADE = 60

const MESSAGES = {
  lessons: 'You must complete all lessons before finishing this course',
  finalProjectSubmit: 'Submit your final project to complete this course',
  finalProjectReview:
    'Your final project is awaiting instructor review',
  finalProjectPass: `Final project must be reviewed with a grade of at least ${PASSING_GRADE} to complete this course`,
  previousCourse: 'You must complete the previous course first',
} as const

export function courseRequiresFinalProject(course: CourseWithModules): boolean {
  return getFinalProjectLessonId(course) !== null
}

export function isFinalProjectReviewed(
  submission: ProjectSubmission | null | undefined
): boolean {
  if (!submission) return false
  return (
    submission.status === 'reviewed' || submission.status === 'approved'
  )
}

export function isFinalProjectPassing(
  submission: ProjectSubmission | null | undefined
): boolean {
  if (!submission) return false
  return (
    typeof submission.grade === 'number' &&
    Number.isFinite(submission.grade) &&
    submission.grade >= PASSING_GRADE
  )
}

function lessonsProgress(lessons: LessonWithProgress[]): {
  allLessonsCompleted: boolean
  completedLessons: number
  totalLessons: number
} {
  const totalLessons = lessons.length
  const completedLessons = lessons.filter((l) => l.completed).length
  return {
    allLessonsCompleted: totalLessons > 0 && completedLessons === totalLessons,
    completedLessons,
    totalLessons,
  }
}

/**
 * Pure completion check from curriculum lessons and optional final project submission.
 */
export function isCourseCompleted(
  course: CourseWithModules,
  lessons?: LessonWithProgress[],
  submission?: ProjectSubmission | null,
  options?: {
    previousCourseCompleted?: boolean
    sequenceApplies?: boolean
  }
): boolean {
  const lessonList = lessons ?? getCourseLessonsForCompletion(course)
  const { allLessonsCompleted } = lessonsProgress(lessonList)

  if (!allLessonsCompleted) return false

  if (courseRequiresFinalProject(course)) {
    if (!submission) return false
    if (!isFinalProjectReviewed(submission)) return false
    if (!isFinalProjectPassing(submission)) return false
  }

  const sequenceApplies = options?.sequenceApplies ?? false
  if (sequenceApplies && options?.previousCourseCompleted === false) {
    return false
  }

  return true
}

export function buildCompletionStatus(
  course: CourseWithModules,
  submission: ProjectSubmission | null,
  options: {
    previousCourseCompleted: boolean
    previousCourseId: string | null
    previousCourseTitle: string | null
    sequenceApplies: boolean
  }
): CourseCompletionStatus {
  const lessons = getCourseLessonsForCompletion(course)
  const { allLessonsCompleted, completedLessons, totalLessons } =
    lessonsProgress(lessons)
  const finalProjectRequired = courseRequiresFinalProject(course)
  const finalProjectSubmitted = Boolean(submission)
  const finalProjectReviewed = isFinalProjectReviewed(submission)
  const finalProjectPassed = isFinalProjectPassing(submission)
  const finalProjectGrade =
    submission?.grade !== null && submission?.grade !== undefined
      ? submission.grade
      : null

  const canComplete = isCourseCompleted(course, lessons, submission, {
    previousCourseCompleted: options.previousCourseCompleted,
    sequenceApplies: options.sequenceApplies,
  })

  const completionPercentage = computeCompletionPercentage({
    allLessonsCompleted,
    completedLessons,
    totalLessons,
    finalProjectRequired,
    finalProjectSubmitted,
    finalProjectReviewed,
    finalProjectPassed,
    isCourseCompleted: canComplete,
  })

  const base = {
    allLessonsCompleted,
    finalProjectSubmitted,
    finalProjectRequired,
    finalProjectReviewed,
    finalProjectPassed,
    finalProjectGrade,
    previousCourseCompleted: options.previousCourseCompleted,
    previousCourseId: options.previousCourseId,
    previousCourseTitle: options.previousCourseTitle,
    sequenceApplies: options.sequenceApplies,
    completedLessons,
    totalLessons,
    completionPercentage,
    isCourseCompleted: canComplete,
  }

  return {
    ...base,
    canComplete,
    message: canComplete ? null : resolveBlockMessage(base),
  }
}

export function computeCompletionPercentage(
  status: Pick<
    CourseCompletionStatus,
    | 'allLessonsCompleted'
    | 'completedLessons'
    | 'totalLessons'
    | 'finalProjectRequired'
    | 'finalProjectSubmitted'
    | 'finalProjectReviewed'
    | 'finalProjectPassed'
    | 'isCourseCompleted'
  >
): number {
  if (status.isCourseCompleted) return 100

  let earned = 0
  let total = 0

  const lessonTotal = status.totalLessons > 0 ? status.totalLessons : 1
  total += lessonTotal
  earned += status.completedLessons

  if (status.finalProjectRequired) {
    total += 3
    if (status.finalProjectSubmitted) earned += 1
    if (status.finalProjectReviewed) earned += 1
    if (status.finalProjectPassed) earned += 1
  }

  return Math.min(100, Math.round((earned / total) * 100))
}

function resolveBlockMessage(
  status: Omit<CourseCompletionStatus, 'canComplete' | 'message'>
): string | null {
  if (!status.allLessonsCompleted) return MESSAGES.lessons

  if (status.finalProjectRequired) {
    if (!status.finalProjectSubmitted) return MESSAGES.finalProjectSubmit
    if (!status.finalProjectReviewed) return MESSAGES.finalProjectReview
    if (!status.finalProjectPassed) return MESSAGES.finalProjectPass
  }

  if (status.sequenceApplies && !status.previousCourseCompleted) {
    return status.previousCourseTitle
      ? `${MESSAGES.previousCourse} (${status.previousCourseTitle})`
      : MESSAGES.previousCourse
  }

  return null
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
  return status.isCourseCompleted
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

export async function evaluateCourseCompletion(
  supabase: SupabaseClient,
  userId: string,
  course: CourseWithModules,
  options?: { skipSequenceCheck?: boolean }
): Promise<CourseCompletionStatus> {
  const submission = await fetchUserProjectSubmission(
    supabase,
    userId,
    course.id
  )

  const previous = options?.skipSequenceCheck
    ? {
        previousCourseCompleted: true,
        previousCourseId: null,
        previousCourseTitle: null,
        sequenceApplies: false,
      }
    : await checkPreviousCourse(supabase, userId, course.id)

  return buildCompletionStatus(course, submission, previous)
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
    progress: completion.completionPercentage,
    lesson_progress: lessonProgress,
    is_course_complete: completion.isCourseCompleted,
    completion,
  }
}

async function fetchSubmissionsByCourseIds(
  supabase: SupabaseClient,
  userId: string,
  courseIds: string[]
): Promise<Map<string, ProjectSubmission>> {
  if (courseIds.length === 0) return new Map()

  const { data, error } = await supabase
    .from('project_submissions')
    .select(
      'id, user_id, course_id, title, description, file_url, status, grade, feedback, created_at'
    )
    .eq('user_id', userId)
    .in('course_id', courseIds)

  if (error) {
    console.error('[course-completion] batch submissions:', error.message)
    return new Map()
  }

  const map = new Map<string, ProjectSubmission>()
  for (const row of data ?? []) {
    const courseId = String(row.course_id)
    map.set(courseId, {
      id: String(row.id),
      user_id: String(row.user_id),
      course_id: courseId,
      title: String(row.title ?? ''),
      description: String(row.description ?? ''),
      file_url: String(row.file_url ?? ''),
      status: row.status as ProjectSubmission['status'],
      feedback: (row.feedback as string | null) ?? null,
      grade:
        typeof row.grade === 'number' && Number.isFinite(row.grade)
          ? row.grade
          : null,
      created_at: String(row.created_at ?? new Date().toISOString()),
    })
  }
  return map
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
  const submissionMap = await fetchSubmissionsByCourseIds(
    supabase,
    userId,
    courses.map((c) => c.id)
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

    const submission = submissionMap.get(course.id) ?? null
    const completion = buildCompletionStatus(course, submission, {
      previousCourseCompleted,
      previousCourseId,
      previousCourseTitle,
      sequenceApplies,
    })

    results.push(attachCompletionToCourse(course, completion))
  }

  return results
}
