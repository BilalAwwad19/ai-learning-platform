"use client"

import { useCallback, useState } from "react"
import { useRouter } from "next/navigation"

import { GuidedLessonFlow } from "@/components/guided-lesson-flow"
import { LessonFocusModeProvider } from "@/components/lesson-focus-mode-provider"
import { LessonEmptyState } from "@/components/lesson-content-state"
import { notify } from "@/lib/notify"
import { courseHref, lessonHref } from "@/lib/routes"
import type { LessonSequenceAccess } from "@/lib/lesson-sequence"
import type { TutorLessonPlanStep } from "@/lib/ai-tutor/types"
import type { TutorUiBootstrap } from "@/lib/ai-tutor/user-lesson-state"
import type {
  CourseWithModules,
  LessonSection,
  LessonWithProgress,
} from "@/lib/types"

interface Props {
  userId: string
  course: CourseWithModules
  lesson: LessonWithProgress
  sequenceAccess: LessonSequenceAccess
  markCompleteAction: () => Promise<{ success: boolean; error?: string }>
  tutorSteps: TutorLessonPlanStep[]
  tutorBootstrap: TutorUiBootstrap
  aiTutorEnabled: boolean
  guidedHasContent: boolean
  lessonSections: LessonSection[]
  hasLessonContent: boolean
  initialFocusMode?: boolean
}

export default function LessonContent({
  userId,
  course,
  lesson,
  sequenceAccess,
  markCompleteAction,
  tutorSteps,
  tutorBootstrap,
  aiTutorEnabled,
  guidedHasContent,
  lessonSections,
  hasLessonContent,
  initialFocusMode = false,
}: Props) {
  const router = useRouter()
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(
    sequenceAccess.message
  )

  const modules = Array.isArray(course.modules) ? course.modules : []
  const courseTitle = course.title || "Untitled course"
  const lessonTitle = lesson.title || "Untitled lesson"
  const courseUrl = courseHref(course.id)

  const currentModule = modules.find((m) =>
    (Array.isArray(m.lessons) ? m.lessons : []).some((l) => l.id === lesson.id)
  )

  const moduleLessons = [
    ...(Array.isArray(currentModule?.lessons) ? currentModule.lessons : []),
  ].sort((a, b) => {
    const aOrder =
      typeof (a as LessonWithProgress & { lesson_order?: number }).lesson_order ===
      "number"
        ? (a as LessonWithProgress & { lesson_order?: number }).lesson_order!
        : a.order_index
    const bOrder =
      typeof (b as LessonWithProgress & { lesson_order?: number }).lesson_order ===
      "number"
        ? (b as LessonWithProgress & { lesson_order?: number }).lesson_order!
        : b.order_index
    return aOrder - bOrder
  })

  const currentIndex = moduleLessons.findIndex((l) => l.id === lesson.id)
  const prevLesson = currentIndex > 0 ? moduleLessons[currentIndex - 1] : null
  const nextLesson =
    currentIndex >= 0 && currentIndex < moduleLessons.length - 1
      ? moduleLessons[currentIndex + 1]
      : null

  const prevLessonHref = prevLesson ? lessonHref(course.id, prevLesson.id) : null
  const nextLessonHref = nextLesson ? lessonHref(course.id, nextLesson.id) : null

  const canMarkComplete =
    !lesson.completed && sequenceAccess.canMarkComplete && !isSubmitting
  const blockMessage = submitError ?? sequenceAccess.message

  const handleMarkComplete = useCallback(async () => {
    if (!canMarkComplete) return { success: false as const }
    setIsSubmitting(true)
    setSubmitError(null)
    const result = await markCompleteAction()
    setIsSubmitting(false)
    if (!result.success) {
      const msg = result.error ?? "Could not mark lesson complete"
      setSubmitError(msg)
      notify.error("Lesson not completed", msg)
      return { success: false as const }
    }
    notify.success("Lesson completed")
    router.refresh()
    return { success: true as const }
  }, [canMarkComplete, markCompleteAction, router])

  if (!currentModule) {
    return (
      <div className="flex flex-1 items-center justify-center p-8 text-center text-muted-foreground">
        <p>Lesson could not be loaded. The module may have been removed.</p>
      </div>
    )
  }

  if (!hasLessonContent) {
    return (
      <LessonEmptyState
        message="Lesson content is not available"
        backHref={courseUrl ?? `/courses/${course.id}`}
      />
    )
  }

  return (
    <LessonFocusModeProvider initialFocusMode={initialFocusMode}>
      <GuidedLessonFlow
        userId={userId}
        courseId={course.id}
        courseTitle={courseTitle}
        lessonId={lesson.id}
        lessonTitle={lessonTitle}
        lessonSections={lessonSections}
        tutorSteps={tutorSteps}
        tutorBootstrap={tutorBootstrap}
        aiTutorEnabled={aiTutorEnabled}
        guidedHasContent={guidedHasContent}
        nextLessonHref={nextLessonHref}
        prevLessonHref={prevLessonHref}
        canMarkComplete={canMarkComplete}
        lessonCompleted={lesson.completed}
        onMarkComplete={handleMarkComplete}
        markCompleteBlockMessage={blockMessage}
        courseCompletedLessons={course.completed_lessons}
        courseTotalLessons={course.total_lessons}
      />
    </LessonFocusModeProvider>
  )
}
