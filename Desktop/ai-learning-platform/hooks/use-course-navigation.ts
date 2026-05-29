"use client"

import { useCallback } from "react"

import {
  courseHref,
  courseResumeHref,
  logCourseNavigation,
  resolveCourseId,
} from "@/lib/routes"
import type { CourseWithModules } from "@/lib/types"
import { useSafeRouter } from "@/hooks/use-safe-router"

type NavigateCourseOptions = {
  /** When true, opens the next lesson; otherwise opens the course overview page. */
  resume?: boolean
}

/**
 * Programmatic course navigation (prefer `<Link href={courseHref(course)} />` when possible).
 */
export function useCourseNavigation() {
  const { router, safePush } = useSafeRouter()

  const navigateToCourse = useCallback(
    (course: CourseWithModules, options?: NavigateCourseOptions) => {
      const courseId = resolveCourseId(course)

      logCourseNavigation("click", course, null)

      if (!courseId) {
        console.error("[course-navigation] blocked: missing course id", { course })
        return
      }

      const url = options?.resume
        ? courseResumeHref(course)
        : courseHref(courseId)

      logCourseNavigation("navigate", course, url)

      if (!url) {
        console.error("[course-navigation] blocked: could not build URL", {
          courseId,
          resume: options?.resume ?? false,
        })
        return
      }

      if (!router) return

      console.log("[course-navigation] final URL:", url)
      safePush(url)
    },
    [router, safePush]
  )

  return { navigateToCourse }
}
