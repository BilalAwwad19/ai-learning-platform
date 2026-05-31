/**
 * SERVER LAYER — enrollments + completion enrichment.
 * SOURCE OF TRUTH — DO NOT DUPLICATE LOGIC: lib/course-completion.ts
 */
import type { SupabaseClient } from "@supabase/supabase-js"
import { enrichCoursesWithCompletion } from "@/lib/course-completion"
import { fetchCourseWithCurriculum } from "@/lib/courses"
import { hasValidId, resolveCourseId } from "@/lib/routes"
import type { CourseWithModules } from "@/lib/types"

export async function isUserEnrolled(
  supabase: SupabaseClient,
  userId: string | undefined,
  courseId: string
): Promise<boolean> {
  if (!userId || !courseId) return false

  const { data, error } = await supabase
    .from("enrollments")
    .select("user_id")
    .eq("user_id", userId)
    .eq("course_id", courseId)
    .maybeSingle()

  if (error) {
    console.error("[enrollments] failed to check enrollment:", {
      userId,
      courseId,
      code: error.code,
      message: error.message,
    })
    return false
  }

  return !!data
}

export async function enrollUserInCourse(
  supabase: SupabaseClient,
  userId: string,
  courseId: string
): Promise<{ enrolled: boolean; error?: string }> {
  const enrollment = {
    user_id: userId,
    course_id: courseId,
    enrolled_at: new Date().toISOString(),
  }

  const { error: upsertError } = await supabase
    .from("enrollments")
    .upsert(enrollment, {
      onConflict: "user_id,course_id",
      ignoreDuplicates: true,
    })

  if (!upsertError || upsertError.code === "23505") {
    return { enrolled: true }
  }

  const alreadyEnrolled = await isUserEnrolled(supabase, userId, courseId)
  if (alreadyEnrolled) return { enrolled: true }

  const { error } = await supabase.from("enrollments").insert(enrollment)

  if (error) {
    if (error.code === "23505") {
      return { enrolled: true }
    }

    console.error("[enrollments] failed to enroll user:", {
      userId,
      courseId,
      code: error.code,
      message: error.message,
    })

    return { enrolled: false, error: error.message }
  }

  return { enrolled: true }
}

export async function fetchEnrolledCourseIds(
  supabase: SupabaseClient,
  userId: string | undefined
): Promise<string[]> {
  if (!userId) return []

  const { data, error } = await supabase
    .from("enrollments")
    .select("course_id, courses:course_id(id)")
    .eq("user_id", userId)
    .order("enrolled_at", { ascending: false })

  if (error) {
    console.error("[enrollments] failed to fetch enrolled courses:", {
      userId,
      code: error.code,
      message: error.message,
    })
    return []
  }

  return (data ?? [])
    .map((row) => {
      const nested = row.courses as { id?: string } | { id?: string }[] | null
      const nestedId = Array.isArray(nested) ? nested[0]?.id : nested?.id
      const courseId = row.course_id ?? nestedId
      return typeof courseId === "string" ? courseId.trim() : ""
    })
    .filter((courseId): courseId is string => hasValidId(courseId))
}

export async function fetchEnrolledCoursesWithCurriculum(
  supabase: SupabaseClient,
  userId: string | undefined
): Promise<CourseWithModules[]> {
  const courseIds = await fetchEnrolledCourseIds(supabase, userId)
  if (!userId || courseIds.length === 0) return []

  const courses = await Promise.all(
    courseIds.map((courseId) =>
      fetchCourseWithCurriculum(supabase, courseId, { userId })
    )
  )

  const valid = courses
    .map((course, index) => {
      if (!course) return null
      const id = resolveCourseId(course) ?? courseIds[index]
      if (!hasValidId(id)) return null
      return { ...course, id }
    })
    .filter((course): course is CourseWithModules => course !== null)

  return enrichCoursesWithCompletion(supabase, userId, valid)
}
