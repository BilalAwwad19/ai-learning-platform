import { createClient } from "@/lib/supabase/server"
import { fetchCourseWithCurriculum } from "@/lib/courses"
import { enrollUserInCourse, isUserEnrolled } from "@/lib/enrollments"
import { enrichCourseWithCompletion } from "@/lib/course-completion"
import {
  fetchCourseFinalProject,
  fetchUserProjectSubmission,
} from "@/lib/final-projects"
import { notFound } from "next/navigation"
import { hasValidId } from "@/lib/routes"
import { revalidatePath } from "next/cache"
import CourseContent from "./course-content"

interface CoursePageProps {
  params: Promise<{
    courseId: string
  }>
}

export default async function CoursePage({ params }: CoursePageProps) {
  const { courseId: rawCourseId } = await params
  const courseId = decodeURIComponent(rawCourseId).trim()

  if (!hasValidId(courseId)) {
    console.error("[course-page] invalid courseId param", { rawCourseId, courseId })
    notFound()
  }

  console.log("[course-page] loading course", { courseId })

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  let course = await fetchCourseWithCurriculum(supabase, courseId, {
    userId: user?.id,
  })

  if (!course) {
    notFound()
  }

  const enrolled = await isUserEnrolled(supabase, user?.id, courseId)

  if (user && enrolled) {
    course = await enrichCourseWithCompletion(supabase, user.id, course)
  }

  const finalProject = await fetchCourseFinalProject(supabase, courseId, {
    course,
  })
  const submission = user
    ? await fetchUserProjectSubmission(supabase, user.id, courseId)
    : null

  const defaultCompletion = {
    canComplete: false,
    isCourseCompleted: false,
    allLessonsCompleted: false,
    finalProjectRequired: Boolean(finalProject?.lesson_id),
    finalProjectSubmitted: Boolean(submission),
    finalProjectReviewed: false,
    finalProjectPassed: false,
    finalProjectGrade: submission?.grade ?? null,
    completionPercentage: course.progress ?? 0,
    previousCourseCompleted: true,
    previousCourseId: null,
    previousCourseTitle: null,
    sequenceApplies: false,
    completedLessons: course.completed_lessons ?? 0,
    totalLessons: course.total_lessons ?? 0,
    message: null as string | null,
  }

  async function enrollAction() {
    "use server"

    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) return

    await enrollUserInCourse(supabase, user.id, courseId)
    revalidatePath(`/courses/${courseId}`)
    revalidatePath(`/courses/${courseId}/final-project`)
    revalidatePath("/my-courses")
    revalidatePath("/dashboard")
  }

  return (
    <CourseContent
      course={course}
      isEnrolled={enrolled}
      enrollAction={enrollAction}
      finalProject={finalProject}
      isLoggedIn={!!user}
      submission={submission}
      completion={course.completion ?? defaultCompletion}
    />
  )
}
