"use client"

import { AlertCircle, BookOpen, ListChecks, Target } from "lucide-react"
import { LessonMarkdown } from "@/components/lesson-markdown"
import { Badge } from "@/components/ui/badge"
import { ds } from "@/lib/design-system"
import { guidedQuestionTypeLabel } from "@/lib/guided-practice-quality"
import { resolveStructuredPracticeQuizQuestion } from "@/lib/lesson-sections"
import type { TutorLessonPlanStep } from "@/lib/ai-tutor/types"
import { cn } from "@/lib/utils"

export function GuidedStepPanel({
  step,
  practiceQuestionsError,
}: {
  step: TutorLessonPlanStep
  practiceQuestionsError?: string | null
}) {
  const structuredQuestion =
    step.mode === "practice" || step.mode === "quiz"
      ? resolveStructuredPracticeQuizQuestion({
          sectionType: step.mode,
          content: step.bodyMarkdown,
          explanationText: step.objective,
          lessonTitle: step.title,
        })
      : null

  if (!step.bodyMarkdown?.trim()) {
    return (
      <div
        className={cn(
          "mt-4 text-center",
          ds.surface.calloutDashed,
          ds.alert.warning,
          ds.learning.panelPad
        )}
      >
        <AlertCircle className="mx-auto mb-2 h-6 w-6 text-amber-600" />
        <p className={ds.typography.description}>
          No content was found in the database for this section.
        </p>
      </div>
    )
  }

  return (
    <div className={cn("mt-4", ds.learning.stack)}>
      {step.mode === "orientation" && (
        <div className="flex flex-wrap gap-2">
          <Badge variant="secondary" className="gap-1 font-normal">
            <Target className="h-3 w-3" />
            {step.estimatedDifficulty ?? "Self-paced"}
          </Badge>
          {step.learningOutcomes && step.learningOutcomes.length > 0 && (
            <Badge variant="outline" className="gap-1 font-normal">
              <ListChecks className="h-3 w-3" />
              {step.learningOutcomes.length} outcomes
            </Badge>
          )}
        </div>
      )}

      {step.mode === "core_ideas" && (
        <p className={ds.typography.labelCaps}>
          <BookOpen className="mr-1.5 inline h-3.5 w-3.5" />
          From your lesson material
        </p>
      )}

      {structuredQuestion ? (
        <div className={cn(ds.surface.insetSoft, ds.learning.panelPadCompact, ds.learning.stackTight)}>
          <div className="flex flex-wrap items-center gap-2">
            {structuredQuestion.questionType ? (
              <Badge variant="secondary" className="font-normal">
                {guidedQuestionTypeLabel(structuredQuestion.questionType)}
              </Badge>
            ) : null}
            {structuredQuestion.focusConcept ? (
              <Badge variant="outline" className="font-normal">
                Concept: {structuredQuestion.focusConcept}
              </Badge>
            ) : null}
            <Badge variant="outline">{structuredQuestion.difficulty}</Badge>
          </div>
          <p className={ds.typography.subsectionTitle}>{structuredQuestion.question}</p>
          {structuredQuestion.explanationRef ? (
            <p
              className={cn(
                ds.typography.caption,
                "border-l-2 border-primary/30 pl-2"
              )}
            >
              From the lesson: {structuredQuestion.explanationRef}
            </p>
          ) : null}
          {structuredQuestion.hints[0] ? (
            <p className={ds.typography.caption}>
              Hint: {structuredQuestion.hints[0]}
            </p>
          ) : null}
        </div>
      ) : (
        <LessonMarkdown content={step.bodyMarkdown} />
      )}

      {(step.mode === "practice" || step.mode === "quiz") && (
        <p className={ds.typography.labelCaps}>
          <ListChecks className="mr-1.5 inline h-3.5 w-3.5" />
          {step.mode === "quiz" ? "Quiz section" : "Practice section"} — from database
        </p>
      )}

      {step.mode === "check_understanding" && practiceQuestionsError ? (
        <div className={ds.alert.warning}>{practiceQuestionsError}</div>
      ) : null}

      {step.mode === "check_understanding" &&
        step.checkQuestions &&
        step.checkQuestions.length > 0 && (
          <div className={cn(ds.surface.insetSoft, ds.learning.panelPadCompact, ds.learning.stackTight)}>
            <p className={ds.typography.subsectionTitle}>
              Answer these in your response
            </p>
            <ol className={cn(ds.typography.body, "list-decimal space-y-2 pl-5")}>
              {step.checkQuestions.map((q) => (
                <li key={q}>{q}</li>
              ))}
            </ol>
          </div>
        )}
    </div>
  )
}

function getAnswerPlaceholder(step: TutorLessonPlanStep): string {
  switch (step.mode) {
    case "orientation":
      return "Summarize what this lesson covers and one outcome you want to achieve…"
    case "core_ideas":
      return "Explain one core idea from the material above in your own words…"
    case "practice":
      return "Complete the practice task using the material above…"
    case "quiz":
      return "Answer the quiz prompts using ideas from this lesson…"
    case "check_understanding":
      return "Answer the questions using ideas from this lesson…"
    default:
      return "Type your response…"
  }
}

export { getAnswerPlaceholder }
