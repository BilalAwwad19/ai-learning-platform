'use client'

import { Award, AlertCircle } from 'lucide-react'
import { FinalProjectSubmissionForm } from '@/components/final-project/final-project-submission-form'
import { StudentSubmissionCard } from '@/components/final-project/student-submission-card'
import { LessonMarkdown } from '@/components/lesson-markdown'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import type { FinalProjectBrief, ProjectSubmission } from '@/lib/types'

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
  const canEdit = canSubmit && (!submission || submission.status === 'submitted')

  if (!project) {
    return (
      <Card
        id="final-project"
        className="mt-8 border-dashed scroll-mt-6"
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

  return (
    <Card
      id="final-project"
      className="mt-8 border-primary/25 bg-gradient-to-br from-primary/5 via-background to-background shadow-sm scroll-mt-6"
    >
      <CardHeader className="pb-4">
        <CardTitle className="flex items-center gap-2 text-xl">
          <Award className="h-6 w-6 text-primary shrink-0" />
          Final Project
        </CardTitle>
      </CardHeader>

      <CardContent className="space-y-6">
        {project.description.trim() ? (
          <section className="space-y-2">
            <h3 className="text-lg font-semibold">{project.title}</h3>
            <LessonMarkdown content={project.description} />
          </section>
        ) : project.title ? (
          <h3 className="text-lg font-semibold">{project.title}</h3>
        ) : null}

        {(project.instructions ?? project.requirements ?? '').trim() ? (
          <section className="rounded-lg border bg-muted/20 p-4 sm:p-6 space-y-3">
            <h4 className="text-sm font-semibold uppercase tracking-wide text-foreground">
              Requirements
            </h4>
            <LessonMarkdown content={project.instructions ?? project.requirements ?? ''} />
          </section>
        ) : null}

        {submission && (
          <section className="space-y-2">
            <h4 className="text-sm font-semibold">Your submission</h4>
            <StudentSubmissionCard submission={submission} />
          </section>
        )}

        <section className="rounded-lg border border-dashed p-4 sm:p-6 space-y-4 bg-background">
          <h4 className="text-sm font-semibold">
            {submission && canEdit
              ? 'Update your submission'
              : submission
                ? 'Submission locked'
                : 'Submit your project'}
          </h4>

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

          {submission && !canEdit && (
            <p className="text-sm text-muted-foreground">
              Your project has been reviewed. Contact support if you
              need to make changes.
            </p>
          )}

          <FinalProjectSubmissionForm
            courseId={courseId}
            existing={submission}
            canEdit={canEdit}
            showInlineMessages
          />

          <p className="text-xs text-muted-foreground">
            Accepted files: PDF, ZIP, DOC, DOCX — max 15 MB.
            {canEdit
              ? ' You can update your submission while status is "Submitted".'
              : ''}
          </p>
        </section>
      </CardContent>
    </Card>
  )
}
