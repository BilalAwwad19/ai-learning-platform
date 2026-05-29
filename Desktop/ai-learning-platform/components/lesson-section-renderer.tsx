"use client"

import { useMemo, useState } from "react"
import {
  BookOpen,
  CheckCircle2,
  ChevronDown,
  Code2,
  Lightbulb,
  Target,
  Trophy,
} from "lucide-react"

import { LessonMarkdown } from "@/components/lesson-markdown"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { resolveKeyTermDisplayContent } from "@/lib/key-term-content"
import {
  normalizeLessonSectionsPipeline,
  resolveStructuredPracticeQuizQuestion,
} from "@/lib/lesson-sections"
import type { LessonSection } from "@/lib/types"
import { cn } from "@/lib/utils"

function sectionLabel(type: LessonSection["type"]): string {
  switch (type) {
    case "objective":
      return "What you'll learn"
    case "explanation":
      return "AI Explanation"
    case "example":
      return "Worked Example"
    case "key_term":
      return "Key Term"
    case "practice":
      return "Practice"
    case "quiz":
      return "Assessment"
    case "summary":
      return "Recap"
    default:
      return type
  }
}

export function LessonSectionRenderer({
  section,
  index,
  total,
  completed,
  onContinue,
  showContinue,
  explanationText,
  lessonTitle,
  className,
  variant = "default",
  contentOnly = false,
}: {
  section: LessonSection
  index: number
  total: number
  completed?: boolean
  onContinue?: () => void
  showContinue?: boolean
  explanationText?: string
  lessonTitle?: string
  className?: string
  variant?: "default" | "guided"
  /** When true, parent stage shell renders headers (guided single-step view). */
  contentOnly?: boolean
}) {
  const isGuided = variant === "guided"
  const isGuidedShell = isGuided && contentOnly
  const title = section.title.trim() || section.type
  const cardTitle = sectionLabel(section.type)
  const markdownBody =
    section.type === "key_term"
      ? resolveKeyTermDisplayContent(section.content, section.title)
      : section.content
  const [expanded, setExpanded] = useState(false)
  const structuredQuestion =
    section.type === "practice" || section.type === "quiz"
      ? resolveStructuredPracticeQuizQuestion({
          sectionType: section.type,
          content: section.content,
          explanationText,
          lessonTitle,
        })
      : null

  return (
    <section
      id={`lesson-section-${section.id}`}
      className={cn("scroll-mt-24", className)}
      data-section-type={section.type}
    >
      <Card
        className={cn(
          "rounded-2xl border-border/50 bg-card/80 shadow-sm",
          (isGuided || isGuidedShell) && "border-none bg-transparent shadow-none"
        )}
      >
        {!isGuidedShell ? (
          <CardHeader className={cn("pb-3", isGuided && "px-0 pt-0")}>
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                {section.type === "objective" && (
                  <Target className="h-4 w-4 text-primary" />
                )}
                {section.type === "explanation" && (
                  <BookOpen className="h-4 w-4 text-primary" />
                )}
                {section.type === "example" && (
                  <Code2 className="h-4 w-4 text-primary" />
                )}
                {section.type === "key_term" && (
                  <Lightbulb className="h-4 w-4 text-primary" />
                )}
                {section.type === "summary" && (
                  <Trophy className="h-4 w-4 text-primary" />
                )}
                <CardTitle className={cn("text-base", isGuided && "text-xl")}>
                  {cardTitle}
                </CardTitle>
              </div>
              {completed && !isGuided ? (
                <span className="inline-flex items-center gap-1 text-xs text-green-600">
                  <CheckCircle2 className="h-4 w-4" />
                  Done
                </span>
              ) : null}
            </div>
            {!isGuided ? (
              <p className="text-sm text-muted-foreground">
                Section {index + 1} of {total}
              </p>
            ) : null}
          </CardHeader>
        ) : null}
        <CardContent
          className={cn("space-y-4", (isGuided || isGuidedShell) && "px-0 py-0")}
        >
          {section.type === "key_term" ? (
            <div className="rounded-xl border border-border/60 bg-background/70">
              <button
                type="button"
                className="flex w-full items-center justify-between px-4 py-3 text-left text-sm font-medium"
                onClick={() => setExpanded((v) => !v)}
              >
                <span>{title}</span>
                <ChevronDown
                  className={cn("h-4 w-4 transition-transform", expanded && "rotate-180")}
                />
              </button>
              {expanded ? (
                <div className="border-t border-border/60 px-4 py-3">
                  <LessonMarkdown content={markdownBody} />
                </div>
              ) : null}
            </div>
          ) : section.type === "example" ? (
            <div className="grid gap-4 md:grid-cols-2">
              <div className="rounded-xl bg-muted/40 p-4">
                <LessonMarkdown content={section.content} className="[&_pre]:bg-background" />
              </div>
              <div className="rounded-xl bg-background/70 p-4 text-sm text-muted-foreground">
                Review how this example works, then explain it in your own words before moving on.
              </div>
            </div>
          ) : section.type === "practice" || section.type === "quiz" ? (
            <div className="space-y-3 rounded-xl border border-border/60 bg-background/70 p-4">
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm font-medium">{structuredQuestion?.question}</p>
                <Badge variant="outline">{structuredQuestion?.difficulty ?? "basic"}</Badge>
              </div>
              {structuredQuestion && structuredQuestion.hints.length > 0 ? (
                <p className="text-xs text-muted-foreground">
                  Hint: {structuredQuestion.hints[0]}
                </p>
              ) : null}
            </div>
          ) : (
            <LessonMarkdown content={markdownBody.trim() ? markdownBody : section.content} />
          )}

          {showContinue && !isGuided && !isGuidedShell ? (
            <div className="flex justify-end">
              <Button type="button" onClick={onContinue}>
                Continue
              </Button>
            </div>
          ) : null}
        </CardContent>
      </Card>
    </section>
  )
}

export function LessonSectionsList({
  sections,
  focusMode = false,
  activeSectionIndex = 0,
  completedSectionIds = [],
  onContinueSection,
  className,
}: {
  sections: LessonSection[]
  focusMode?: boolean
  activeSectionIndex?: number
  completedSectionIds?: string[]
  onContinueSection?: (nextIndex: number) => void
  className?: string
}) {
  const pipelineSections = useMemo(
    () => normalizeLessonSectionsPipeline(sections),
    [sections]
  )
  const explanationText = useMemo(
    () =>
      pipelineSections.find((section) => section.type === "explanation")?.content ?? "",
    [pipelineSections]
  )
  const inferredLessonTitle = useMemo(
    () =>
      pipelineSections.find((section) => section.type === "objective")?.title ??
      "this lesson",
    [pipelineSections]
  )

  if (pipelineSections.length === 0) return null

  const visibleSections = focusMode
    ? pipelineSections.slice(activeSectionIndex, activeSectionIndex + 1)
    : pipelineSections

  return (
    <div className={cn("space-y-6 md:space-y-8", className)}>
      {visibleSections.map((section) => {
        const realIndex = pipelineSections.findIndex((s) => s.id === section.id)
        return (
          <LessonSectionRenderer
            key={section.id}
            section={section}
            index={realIndex}
            total={pipelineSections.length}
            completed={completedSectionIds.includes(section.id)}
            showContinue={realIndex < pipelineSections.length - 1}
            explanationText={explanationText}
            lessonTitle={inferredLessonTitle}
            onContinue={() =>
              onContinueSection?.(Math.min(realIndex + 1, pipelineSections.length - 1))
            }
          />
        )
      })}
      {!focusMode && pipelineSections.length > 0 ? (
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-primary transition-all"
            style={{
              width: `${Math.max(
                0,
                Math.min(100, (completedSectionIds.length / pipelineSections.length) * 100)
              )}%`,
            }}
          />
        </div>
      ) : null}
    </div>
  )
}
