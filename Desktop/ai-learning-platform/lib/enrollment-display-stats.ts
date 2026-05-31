/**
 * Display aggregations over server-enriched enrollment rows.
 * SOURCE OF TRUTH — DO NOT DUPLICATE LOGIC: use fields from enrichCoursesWithCompletion().
 */

import type { CourseWithModules } from '@/lib/types'

export function countEnrolledCourses(courses: CourseWithModules[]): number {
  return courses.length
}

export function countCompletedCourses(courses: CourseWithModules[]): number {
  return courses.filter((c) => c.is_course_complete === true).length
}

/** In progress = started but not fully completed per course-completion rules. */
export function countInProgressCourses(courses: CourseWithModules[]): number {
  return courses.filter(
    (c) => c.is_course_complete !== true && (c.progress ?? 0) > 0
  ).length
}
