'use client'

import Link from 'next/link'
import { Award, BookOpen, Check, FileCheck } from 'lucide-react'

import { cn } from '@/lib/utils'
import { ds } from '@/lib/design-system'
import type { CourseCompletionStatus } from '@/lib/types'

type StepState = 'done' | 'current' | 'upcoming'

function stepClass(state: StepState): string {
  if (state === 'done') return 'border-primary/40 bg-primary/10 text-primary'
  if (state === 'current') return 'border-primary bg-primary/15 text-foreground'
  return 'border-border/60 bg-muted/30 text-muted-foreground'
}

export function LearningJourneyRail({
  courseId,
  completion,
  finalProjectLessonHref,
  className,
}: {
  courseId: string
  completion: CourseCompletionStatus
  finalProjectLessonHref?: string | null
  className?: string
}) {
  const lessonsDone = completion.allLessonsCompleted
  const finalDone =
    completion.finalProjectPassed ||
    (completion.finalProjectReviewed && completion.finalProjectSubmitted)
  const certDone = completion.isCourseCompleted

  const steps: {
    id: string
    label: string
    icon: typeof BookOpen
    state: StepState
    href?: string
  }[] = [
    {
      id: 'lessons',
      label: 'Lessons',
      icon: BookOpen,
      state: lessonsDone ? 'done' : 'current',
    },
    {
      id: 'final',
      label: 'Final project',
      icon: FileCheck,
      state: finalDone ? 'done' : lessonsDone ? 'current' : 'upcoming',
      href: finalProjectLessonHref ?? `#final-project`,
    },
    {
      id: 'certificate',
      label: 'Certificate',
      icon: Award,
      state: certDone ? 'done' : finalDone && lessonsDone ? 'current' : 'upcoming',
      href: certDone ? `/certificates/${courseId}` : undefined,
    },
  ]

  return (
    <nav
      aria-label="Learning path"
      className={cn(
        ds.surface.insetSoft,
        'flex flex-wrap items-center gap-2 p-3',
        className
      )}
    >
      {steps.map((step, index) => {
        const Icon = step.icon
        const inner = (
          <>
            <span
              className={cn(
                'flex h-7 w-7 shrink-0 items-center justify-center rounded-full border',
                stepClass(step.state)
              )}
            >
              {step.state === 'done' ? (
                <Check className="h-3.5 w-3.5" aria-hidden />
              ) : (
                <Icon className="h-3.5 w-3.5" aria-hidden />
              )}
            </span>
            <span className="text-xs font-medium">{step.label}</span>
          </>
        )

        return (
          <div key={step.id} className="flex items-center gap-2">
            {step.href && (step.state === 'done' || step.state === 'current') ? (
              <Link
                href={step.href}
                className={cn(
                  'inline-flex items-center gap-2 rounded-lg px-2 py-1.5',
                  ds.transition.colors,
                  'hover:bg-muted/60'
                )}
              >
                {inner}
              </Link>
            ) : (
              <span className="inline-flex items-center gap-2 px-2 py-1.5 opacity-80">
                {inner}
              </span>
            )}
            {index < steps.length - 1 ? (
              <span
                className="hidden h-px w-6 bg-border/60 sm:block"
                aria-hidden
              />
            ) : null}
          </div>
        )
      })}
    </nav>
  )
}
