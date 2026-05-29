"use client"

import { AlertCircle, BookOpen, ListChecks, Target } from "lucide-react"
import { LessonMarkdown } from "@/components/lesson-markdown"
import { Badge } from "@/components/ui/badge"
import { guidedQuestionTypeLabel } from "@/lib/guided-practice-quality"
import { resolveStructuredPracticeQuizQuestion } from "@/lib/lesson-sections"
import type { TutorLessonPlanStep } from "@/lib/ai-tutor/types"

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
      <div className="mt-4 rounded-lg border border-dashed border-amber-500/40 bg-amber-500/5 px-4 py-6 text-center text-sm text-muted-foreground">
        <AlertCircle className="mx-auto mb-2 h-6 w-6 text-amber-600" />
        No content was found in the database for this section.
      </div>
    )
  }

  return (
    <div className="mt-4 space-y-4">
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
        <p className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
          <BookOpen className="h-3.5 w-3.5" />
          From your lesson material
        </p>
      )}

      {structuredQuestion ? (
        <div className="rounded-lg border bg-muted/30 p-4 space-y-2">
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
          <p className="text-sm font-semibold leading-relaxed">
            {structuredQuestion.question}
          </p>
          {structuredQuestion.explanationRef ? (
            <p className="text-xs text-muted-foreground border-l-2 border-primary/30 pl-2">
              From the lesson: {structuredQuestion.explanationRef}
            </p>
          ) : null}
          {structuredQuestion.hints[0] ? (
            <p className="text-xs text-muted-foreground">
              Hint: {structuredQuestion.hints[0]}
            </p>
          ) : null}
        </div>
      ) : (
        <LessonMarkdown content={step.bodyMarkdown} />
      )}

      {(step.mode === "practice" || step.mode === "quiz") && (
        <p className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
          <ListChecks className="h-3.5 w-3.5" />
          {step.mode === "quiz" ? "Quiz section" : "Practice section"} — from database
        </p>
      )}

      {step.mode === "check_understanding" && practiceQuestionsError && (
        <div className="rounded-lg border border-amber-500/35 bg-amber-500/5 px-3 py-2 text-sm text-amber-900 dark:text-amber-100">
          {practiceQuestionsError}
        </div>
      )}

      {step.mode === "check_understanding" &&
        step.checkQuestions &&
        step.checkQuestions.length > 0 && (
          <div className="rounded-lg border bg-muted/30 p-4 space-y-2">
            <p className="text-sm font-semibold">Answer these in your response</p>
            <ol className="list-decimal space-y-2 pl-5 text-sm leading-relaxed">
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
