'use client'

import Link from 'next/link'
import { Award, AlertCircle } from 'lucide-react'
import { FinalProjectSubmissionSection } from '@/components/final-project/final-project-submission-section'
import { LessonMarkdown } from '@/components/lesson-markdown'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { getSubmissionDisplayLabel } from '@/lib/final-project-submission'
import { lessonHref } from '@/lib/routes'
import { ds } from '@/lib/design-system'
import { cn } from '@/lib/utils'
import type { FinalProjectBrief, ProjectSubmission } from '@/lib/types'

function submissionStatusBadgeClass(
  submission: ProjectSubmission | null
): string {
  if (!submission) {
    return 'bg-muted text-muted-foreground'
  }
  return getSubmissionDisplayLabel(submission) === 'Reviewed'
    ? 'bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-300'
    : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
}

function submissionStatusLabel(submission: ProjectSubmission | null): string {
  if (!submission) return 'Not submitted'
  return getSubmissionDisplayLabel(submission)
}

export function CourseFinalProjectPanel({
  courseId,
  project,
  isLoggedIn,
  isEnrolled,
  submission,
}: {
  courseId: string
  project: FinalProjectBrief | null
  isLoggedIn: boolean
  isEnrolled: boolean
  submission: ProjectSubmission | null
}) {
  const canSubmit = isLoggedIn && isEnrolled
  const instructions = (project?.instructions ?? project?.requirements ?? '').trim()
  const hasBody =
    Boolean(project?.description.trim()) || Boolean(instructions)

  if (!project || (!project.title && !hasBody)) {
    return (
      <Card
        id="final-project"
        className={cn(ds.surface.calloutDashed, 'scroll-mt-6')}
      >
        <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
          <AlertCircle className="h-8 w-8 text-muted-foreground/70" />
          <p className="text-sm font-medium">Final project not available</p>
          <p className="text-sm text-muted-foreground max-w-md">
            Final project content has not been published for this course yet.
          </p>
        </CardContent>
      </Card>
    )
  }

  const statusLabel = submissionStatusLabel(submission)
  const lessonLink =
    project.lesson_id && lessonHref(courseId, project.lesson_id)

  return (
    <Card id="final-project" className={cn(ds.surface.celebration, 'scroll-mt-6')}>
      <CardHeader className={ds.spacing.cardBodyCompact}>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <CardTitle className="flex items-center gap-2 text-xl">
            <Award className="h-6 w-6 text-primary shrink-0" />
            Final Project
          </CardTitle>
          <Badge
            variant="secondary"
            className={cn('shrink-0', submissionStatusBadgeClass(submission))}
          >
            {statusLabel}
          </Badge>
        </div>
      </CardHeader>

      <CardContent className={cn(ds.spacing.cardBody, 'space-y-6 pt-0')}>
        {project.title ? (
          <h3 className="text-lg font-semibold">{project.title}</h3>
        ) : null}

        {project.description.trim() ? (
          <section className="lesson-prose max-w-[65ch] space-y-2">
            <LessonMarkdown content={project.description} />
          </section>
        ) : null}

        {instructions ? (
          <section className={cn(ds.surface.insetSoft, 'space-y-3 p-4 sm:p-6')}>
            <h4 className={ds.typography.labelCaps}>Requirements</h4>
            <LessonMarkdown content={instructions} />
          </section>
        ) : null}

        {lessonLink ? (
          <Button variant="outline" size="sm" asChild>
            <Link href={lessonLink}>Open final project lesson</Link>
          </Button>
        ) : null}

        <section className={cn(ds.surface.calloutDashed, 'space-y-4 p-4 sm:p-6')}>
          <h4 className={ds.typography.subsectionTitle}>Submit your project</h4>

          {!isLoggedIn && (
            <p className="text-sm text-muted-foreground">
              Sign in to submit your final project.
            </p>
          )}

          {isLoggedIn && !isEnrolled && (
            <p className="text-sm text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 rounded-md px-3 py-2">
              Enroll in this course to unlock submission.
            </p>
          )}

          <FinalProjectSubmissionSection
            courseId={courseId}
            lessonId={project.lesson_id}
            lessonTitle={project.title}
            submission={submission}
            canSubmit={canSubmit}
            variant="full"
            showInlineMessages
          />
        </section>
      </CardContent>
    </Card>
  )
}
