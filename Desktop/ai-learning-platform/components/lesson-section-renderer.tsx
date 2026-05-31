"use client"

import { useMemo, useState } from "react"
import {
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ClipboardCheck,
  Code2,
  Lightbulb,
  ListChecks,
  Target,
  Trophy,
} from "lucide-react"
import { motion } from "framer-motion"

import { LessonMarkdown } from "@/components/lesson-markdown"
import { PremiumProgressBar } from "@/components/premium-progress-bar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { ds } from "@/lib/design-system"
import {
  getLessonSectionContentVariants,
  getPremiumFadeUpVariants,
  premiumMotionClassName,
  premiumStaggerDelay,
} from "@/lib/guided-step-transition"
import { resolveKeyTermDisplayContent } from "@/lib/key-term-content"
import {
  LESSON_READING_MAX_WIDTH,
  LESSON_SECTION_BODY,
  LESSON_SECTION_SPACING,
  lessonSectionSurfaceFor,
} from "@/lib/lesson-reading"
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
      return "Explanation"
    case "example":
      return "Worked example"
    case "key_term":
      return "Key term"
    case "practice":
      return "Practice"
    case "quiz":
      return "Quiz"
    case "summary":
      return "Summary"
    default:
      return type
  }
}

function SectionTypeIcon({ type }: { type: LessonSection["type"] }) {
  const className = "h-4 w-4 shrink-0 opacity-90"
  switch (type) {
    case "objective":
      return <Target className={cn(className, "text-sky-600 dark:text-sky-400")} />
    case "explanation":
      return <BookOpen className={cn(className, "text-primary")} />
    case "example":
      return <Code2 className={cn(className, "text-amber-600 dark:text-amber-400")} />
    case "key_term":
      return <Lightbulb className={cn(className, "text-violet-600 dark:text-violet-400")} />
    case "practice":
      return <ListChecks className={cn(className, "text-emerald-600 dark:text-emerald-400")} />
    case "quiz":
      return <ClipboardCheck className={cn(className, "text-teal-600 dark:text-teal-400")} />
    case "summary":
      return <Trophy className={cn(className, "text-primary")} />
    default:
      return null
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
  entranceIndex = 0,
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
  /** Stagger entrance in multi-section lists (display only). */
  entranceIndex?: number
}) {
  const isGuided = variant === "guided"
  const isGuidedShell = isGuided && contentOnly
  const title = section.title.trim() || section.type
  const cardTitle = sectionLabel(section.type)
  const surface = lessonSectionSurfaceFor(section.type)
  const sectionMotion = isGuidedShell
    ? getLessonSectionContentVariants()
    : getPremiumFadeUpVariants({ delay: premiumStaggerDelay(entranceIndex) })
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

  const readingColumnClass = cn(LESSON_READING_MAX_WIDTH, "mx-auto w-full")

  const sectionBody = (
    <div
      className={cn(
        LESSON_SECTION_BODY,
        surface.wrapper,
        surface.prose,
        readingColumnClass
      )}
    >
      {section.type === "key_term" ? (
        <div className={cn(ds.surface.insetBordered, ds.shadow.card)}>
          <button
            type="button"
            className={cn(
              "flex w-full items-center justify-between gap-3 text-left text-sm font-medium",
              ds.learning.panelPadCompact
            )}
            onClick={() => setExpanded((v) => !v)}
          >
            <span className="flex items-center gap-2">
              <SectionTypeIcon type={section.type} />
              {title}
            </span>
            <ChevronDown
              className={cn("h-4 w-4 shrink-0 transition-transform", expanded && "rotate-180")}
            />
          </button>
          {expanded ? (
            <div className={cn("border-t", ds.border.subtle, ds.learning.panelPad)}>
              <LessonMarkdown content={markdownBody} />
            </div>
          ) : null}
        </div>
      ) : section.type === "example" ? (
        <div className={ds.learning.stack}>
          <LessonMarkdown content={section.content} />
          <p className="border-l-2 border-amber-500/35 pl-4 text-sm leading-relaxed text-muted-foreground">
            Review how this example works, then explain it in your own words before moving on.
          </p>
        </div>
      ) : section.type === "practice" || section.type === "quiz" ? (
        <div className={ds.learning.stackTight}>
          <div className="flex items-start justify-between gap-3">
            <p className="text-[1.0625rem] font-medium leading-snug">
              {structuredQuestion?.question}
            </p>
            <Badge variant="outline" className="shrink-0">
              {structuredQuestion?.difficulty ?? "basic"}
            </Badge>
          </div>
          {structuredQuestion && structuredQuestion.hints.length > 0 ? (
            <p className="text-sm leading-relaxed text-muted-foreground">
              <span className="font-medium text-foreground/80">Hint:</span>{" "}
              {structuredQuestion.hints[0]}
            </p>
          ) : null}
        </div>
      ) : (
        <LessonMarkdown
          content={markdownBody.trim() ? markdownBody : section.content}
        />
      )}
    </div>
  )

  return (
    <section
      id={`lesson-section-${section.id}`}
      className={cn("scroll-mt-24", className)}
      data-section-type={section.type}
    >
      <Card
        className={cn(
          ds.surface.cardMuted,
          "gap-0 py-0",
          (isGuided || isGuidedShell) && "border-none bg-transparent shadow-none"
        )}
      >
        {!isGuidedShell ? (
          <CardHeader
            className={cn(
              ds.learning.panelPadCompact,
              "pb-3",
              isGuided && "px-0 pt-0"
            )}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <SectionTypeIcon type={section.type} />
                <CardTitle
                  className={cn(
                    isGuided ? ds.typography.sectionTitle : ds.typography.subsectionTitle
                  )}
                >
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
              <p className={ds.typography.caption}>
                Section {index + 1} of {total}
              </p>
            ) : null}
          </CardHeader>
        ) : null}
        <CardContent
          className={cn(
            ds.learning.stack,
            (isGuided || isGuidedShell) && "px-0 py-0"
          )}
        >
          <motion.div
            key={section.id}
            initial={sectionMotion.initial}
            animate={sectionMotion.animate}
            className={premiumMotionClassName}
          >
            {sectionBody}
          </motion.div>

          {showContinue && !isGuided && !isGuidedShell ? (
            <div className="flex justify-end pt-2">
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
    <div className={cn(LESSON_SECTION_SPACING, className)}>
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
            entranceIndex={realIndex}
            onContinue={() =>
              onContinueSection?.(Math.min(realIndex + 1, pipelineSections.length - 1))
            }
          />
        )
      })}
      {!focusMode && pipelineSections.length > 0 ? (
        <PremiumProgressBar
          value={Math.max(
            0,
            Math.min(
              100,
              (completedSectionIds.length / pipelineSections.length) * 100
            )
          )}
        />
      ) : null}
    </div>
  )
}
