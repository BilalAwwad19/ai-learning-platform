import Link from "next/link"
import { createClient } from "@/lib/supabase/server"
import { FinalProjectLessonView } from "@/components/final-project/final-project-lesson-view"
import { enrichCourseWithCompletion } from "@/lib/course-completion"
import { fetchCourseWithCurriculum, findLessonInCourse } from "@/lib/courses"
import { isFinalProjectLesson } from "@/lib/final-project-detection"
import { fetchUserProjectSubmission } from "@/lib/final-projects"
import { buildGuidedLessonPlan } from "@/lib/ai-tutor/build-guided-lesson-plan"
import { getTotalStepsSafe } from "@/lib/ai-tutor/lesson-engine"
import { buildFallbackLessonSections, sectionHasBody } from "@/lib/lesson-sections"
import { prepareLessonSections } from "@/lib/lesson-structure"
import { fetchLessonSectionsCached } from "@/lib/lesson-sections.server"
import {
  parseLessonViewFocus,
  type LessonViewSearchParams,
} from "@/lib/lesson-view-params"
import { isOpenAiConfigured } from "@/lib/server-env"
import { fetchChatHistoryServer } from "@/lib/ai-tutor/tutor-api-server"
import {
  buildTutorUiBootstrap,
  fetchUserLessonState,
  seedUserLessonStateIfMissing,
} from "@/lib/ai-tutor/user-lesson-state"
import { isUserEnrolled } from "@/lib/enrollments"
import { evaluateLessonSequenceAccess } from "@/lib/lesson-sequence"
import { markLessonComplete } from "@/lib/lesson-progress"
import { getProgress } from "@/lib/tutor/progress-manager"
import { notFound, redirect } from "next/navigation"
import { revalidatePath } from "next/cache"
import { Button } from "@/components/ui/button"
import { courseHref } from "@/lib/routes"
import { normalizeLessonDifficulty } from "@/lib/key-term-content"
import LessonContent from "./lesson-content"

interface Props {
  params: Promise<{ courseId: string; lessonId: string }>
  searchParams: Promise<LessonViewSearchParams>
}

function LessonFailedToLoad({
  courseId,
  lessonId,
  message,
}: {
  courseId: string
  lessonId: string
  message?: string
}) {
  const courseUrl = courseHref(courseId) ?? `/courses/${courseId}`
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
      <h1 className="text-lg font-semibold">Lesson failed to load</h1>
      <p className="max-w-md text-sm text-muted-foreground">
        {message ?? "Something went wrong while loading this lesson."}
      </p>
      <Button asChild variant="outline">
        <Link href={courseUrl}>Back to course</Link>
      </Button>
    </div>
  )
}

export default async function LessonPage({ params, searchParams }: Props) {
  let courseId = ""
  let lessonId = ""

  try {
    const [resolved, resolvedSearch] = await Promise.all([params, searchParams])
    courseId = resolved.courseId
    lessonId = resolved.lessonId
    const initialFocusMode = parseLessonViewFocus(resolvedSearch)

    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) redirect(`/courses/${courseId}`)

    let course = await fetchCourseWithCurriculum(supabase, courseId, {
      userId: user.id,
    })
    if (!course) notFound()

    if (!(await isUserEnrolled(supabase, user.id, courseId))) {
      redirect(`/courses/${courseId}`)
    }

    course = await enrichCourseWithCompletion(supabase, user.id, course)

    const lesson = findLessonInCourse(course, lessonId)
    if (!lesson) notFound()

    const modules = Array.isArray(course.modules) ? course.modules : []
    const moduleForLesson = modules.find((m) =>
      (Array.isArray(m.lessons) ? m.lessons : []).some((l) => l.id === lesson.id)
    )
    const moduleLessons = Array.isArray(moduleForLesson?.lessons)
      ? moduleForLesson.lessons
      : []

    const isFinalProject =
      moduleForLesson &&
      isFinalProjectLesson(lesson, moduleLessons, moduleForLesson, modules)

    if (isFinalProject) {
      const legacyLessonContent =
        typeof lesson.content === "string" ? lesson.content.trim() : ""
      const submission = await fetchUserProjectSubmission(
        supabase,
        user.id,
        courseId
      )

      return (
        <FinalProjectLessonView
          course={course}
          lesson={lesson}
          lessonBody={legacyLessonContent}
          submission={submission}
        />
      )
    }

    let lessonSections = [] as Awaited<ReturnType<typeof fetchLessonSectionsCached>>
    try {
      lessonSections = await fetchLessonSectionsCached(supabase, lesson.id)
    } catch (sectionsError) {
      console.error("[lesson-page] lesson_sections fetch failed", {
        courseId,
        lessonId,
        error:
          sectionsError instanceof Error
            ? sectionsError.message
            : String(sectionsError),
      })
      lessonSections = []
    }

    const legacyLessonContent =
      typeof lesson.content === "string" ? lesson.content.trim() : ""
    const moduleTitle =
      course.modules.find((module) =>
        (Array.isArray(module.lessons) ? module.lessons : []).some(
          (moduleLesson) => moduleLesson.id === lesson.id
        )
      )?.title ?? "Module"

    if (lessonSections.length === 0) {
      lessonSections = buildFallbackLessonSections({
        id: lesson.id,
        title: lesson.title,
        content: legacyLessonContent,
        moduleTitle,
      })
      console.warn("[lesson-page] lesson_sections empty; using generated fallback", {
        lessonId: lesson.id,
        generatedCount: lessonSections.length,
      })
    }

    const prepared = prepareLessonSections(lessonSections, {
      lessonId: lesson.id,
      lessonTitle: lesson.title,
      moduleTitle,
      legacyContent: legacyLessonContent,
    }, {
      lessonDifficulty: lesson.lesson_difficulty,
    })
    lessonSections = prepared.sections
    if (prepared.generatedTypes.length > 0) {
      console.log("[lesson-page] standard structure filled missing sections", {
        lessonId: lesson.id,
        generatedTypes: prepared.generatedTypes,
      })
    }

    console.log("[lesson-page] lesson debug", {
      courseId,
      lessonId,
      lessonRow: {
        id: lesson.id,
        module_id: lesson.module_id,
        title: lesson.title,
        hasLegacyContent: legacyLessonContent.length > 0,
        legacyContentLength: legacyLessonContent.length,
      },
    })
    console.log("[lesson-page] lesson_sections debug", {
      lessonId: lesson.id,
      sectionCount: lessonSections.length,
      sectionTypes: lessonSections.map((section) => section.type),
      firstSection: lessonSections[0]
        ? {
            id: lessonSections[0].id,
            lesson_id: lessonSections[0].lesson_id,
            type: lessonSections[0].type,
            order: lessonSections[0].order,
          }
        : null,
    })

    const sequenceAccess = evaluateLessonSequenceAccess(course, lessonId)

    async function markCompleteAction(): Promise<{
      success: boolean
      error?: string
    }> {
      "use server"
      const supabase = await createClient()
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) return { success: false, error: "You must be signed in" }
      if (!(await isUserEnrolled(supabase, user.id, courseId))) {
        return { success: false, error: "You are not enrolled in this course" }
      }
      const result = await markLessonComplete(supabase, user.id, lessonId)
      if (!result.completed) {
        return { success: false, error: result.error }
      }
      revalidatePath(`/courses/${courseId}`)
      revalidatePath(`/courses/${courseId}/lessons/${lessonId}`)
      revalidatePath("/dashboard")
      revalidatePath("/my-courses")
      return { success: true }
    }

    const hasSectionContent = lessonSections.some(sectionHasBody)
    const hasLessonContent = hasSectionContent

    const tutorPlan = buildGuidedLessonPlan({
      lessonId: lesson.id,
      lessonTitle: lesson.title ?? "",
      moduleTitle: moduleForLesson?.title ?? "Module",
      courseTitle: course.title ?? "",
      sections: lessonSections,
      lessonDifficulty: normalizeLessonDifficulty(lesson.lesson_difficulty),
      legacyContent: legacyLessonContent,
    }).plan
    const guidedHasContent = tutorPlan.steps.length > 0
    console.log("[lesson-page] guided content mapping", {
      lessonId: lesson.id,
      dbGuidedCount: lessonSections.filter(
        (s) => s.type === "practice" || s.type === "quiz"
      ).length,
      tutorStepCount: tutorPlan.steps.length,
    })

    const tutorTotalSteps = guidedHasContent ? getTotalStepsSafe(tutorPlan) : 0
    let tutorBootstrap = buildTutorUiBootstrap(null, [], 0)
    if (guidedHasContent && tutorTotalSteps > 0) {
      let tutorMessages: Awaited<ReturnType<typeof fetchChatHistoryServer>> = []
      try {
        tutorMessages = await fetchChatHistoryServer(
          supabase,
          user.id,
          lesson.id
        )
      } catch {
        tutorMessages = []
      }

      try {
        await seedUserLessonStateIfMissing(
          supabase,
          user.id,
          lesson.id,
          tutorTotalSteps,
          tutorMessages
        )
      } catch {
        // non-fatal
      }

      let tutorStateRow: Awaited<ReturnType<typeof fetchUserLessonState>> = null
      try {
        tutorStateRow = await fetchUserLessonState(supabase, user.id, lesson.id)
      } catch {
        tutorStateRow = null
      }
      tutorBootstrap = buildTutorUiBootstrap(
        tutorStateRow,
        tutorMessages,
        tutorTotalSteps
      )

      const ruleProgress = await getProgress(supabase, user.id, lesson.id)
      if (ruleProgress) {
        const dbStep = Math.min(
          tutorTotalSteps,
          Math.max(1, Math.floor(ruleProgress.current_step || 1))
        )
        tutorBootstrap = {
          ...tutorBootstrap,
          activeStep: Math.max(tutorBootstrap.activeStep, dbStep),
          furthestStepReached: Math.max(tutorBootstrap.furthestStepReached, dbStep),
          completionStatus: ruleProgress.completed
            ? "completed"
            : tutorBootstrap.completionStatus,
        }
      }
    }

    const aiTutorEnabled = isOpenAiConfigured()

    return (
      <LessonContent
        course={course}
        lesson={lesson}
        sequenceAccess={sequenceAccess}
        markCompleteAction={markCompleteAction}
        lessonSections={lessonSections}
        hasLessonContent={hasLessonContent}
        userId={user.id}
        guidedHasContent={guidedHasContent}
        tutorSteps={tutorPlan.steps}
        tutorBootstrap={tutorBootstrap}
        aiTutorEnabled={aiTutorEnabled}
        initialFocusMode={initialFocusMode}
      />
    )
  } catch (error) {
    const digest =
      error &&
      typeof error === "object" &&
      "digest" in error &&
      typeof (error as { digest?: unknown }).digest === "string"
        ? (error as { digest: string }).digest
        : ""
    if (digest.startsWith("NEXT_REDIRECT") || digest === "NEXT_NOT_FOUND") {
      throw error
    }
    return (
      <LessonFailedToLoad
        courseId={courseId || "unknown"}
        lessonId={lessonId || "unknown"}
        message={error instanceof Error ? error.message : "Unexpected error"}
      />
    )
  }
}
