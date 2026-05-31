import { getFinalProjectLessonId } from "@/lib/final-project-detection"
import type { CourseWithModules, LessonWithProgress } from "@/lib/types"

export function hasValidId(id: unknown): id is string {
  if (typeof id !== "string") return false
  const trimmed = id.trim()
  if (!trimmed || trimmed === "undefined" || trimmed === "null") return false
  return true
}

/** Resolve course primary key from `id` or legacy `course_id` fields. */
export function resolveCourseId(
  course: { id?: unknown; course_id?: unknown } | unknown
): string | null {
  if (!course || typeof course !== "object") return null
  const record = course as { id?: unknown; course_id?: unknown }
  const raw = record.id ?? record.course_id
  return hasValidId(raw) ? raw.trim() : null
}

export function logCourseNavigation(
  source: string,
  course: unknown,
  url: string | null
): void {
  const courseId = resolveCourseId(course)
  console.log("[course-navigation]", {
    source,
    courseId,
    url,
    course:
      course && typeof course === "object"
        ? {
            id: resolveCourseId(course),
            title: (() => {
              const title = (course as Record<string, unknown>).title
              return typeof title === "string" ? title : undefined
            })(),
          }
        : course,
  })
}

export function courseHref(courseOrId: unknown): string | null {
  const courseId =
    typeof courseOrId === "object" && courseOrId !== null
      ? resolveCourseId(courseOrId)
      : hasValidId(courseOrId)
        ? String(courseOrId).trim()
        : null

  if (!courseId) return null
  return `/courses/${encodeURIComponent(courseId)}`
}

export function lessonHref(courseId: unknown, lessonId: unknown): string | null {
  const resolvedCourseId =
    typeof courseId === "object" && courseId !== null
      ? resolveCourseId(courseId)
      : hasValidId(courseId)
        ? String(courseId).trim()
        : null

  if (!resolvedCourseId || !hasValidId(lessonId)) return null
  return `/courses/${encodeURIComponent(resolvedCourseId)}/lessons/${encodeURIComponent(
    lessonId.trim()
  )}`
}

export function getCourseLessons(course: CourseWithModules): LessonWithProgress[] {
  return (Array.isArray(course.modules) ? course.modules : []).flatMap((module) =>
    Array.isArray(module.lessons) ? module.lessons : []
  )
}

/** Lessons counted toward completion and resume (excludes detected final project). */
export function getCourseLessonsForCompletion(
  course: CourseWithModules
): LessonWithProgress[] {
  const finalProjectId = getFinalProjectLessonId(course)
  const lessons = getCourseLessons(course)
  if (!finalProjectId) return lessons
  return lessons.filter((lesson) => lesson.id !== finalProjectId)
}

export function getResumeLesson(
  course: CourseWithModules
): LessonWithProgress | null {
  const lessons = getCourseLessonsForCompletion(course).filter((lesson) =>
    hasValidId(lesson.id)
  )
  return lessons.find((lesson) => !lesson.completed) ?? lessons.at(-1) ?? null
}

export function courseResumeHref(course: CourseWithModules): string | null {
  const courseId = resolveCourseId(course)
  if (!courseId) return null

  const resumeLesson = getResumeLesson(course)
  if (resumeLesson?.id) {
    const lessonUrl = lessonHref(courseId, resumeLesson.id)
    if (lessonUrl) return lessonUrl
  }

  return courseHref(courseId)
}

export function finalProjectHref(courseId: unknown): string | null {
  if (!hasValidId(courseId)) return null
  return `/courses/${encodeURIComponent(courseId.trim())}/final-project`
}
