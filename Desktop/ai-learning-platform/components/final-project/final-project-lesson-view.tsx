'use client'

import Link from 'next/link'
import { Award, ArrowLeft } from 'lucide-react'
import { DashboardPageShell } from '@/components/dashboard-page-shell'
import { FinalProjectSubmissionSection } from '@/components/final-project/final-project-submission-section'
import { LessonMarkdown } from '@/components/lesson-markdown'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { courseHref } from '@/lib/routes'
import type { CourseWithModules, LessonWithProgress, ProjectSubmission } from '@/lib/types'

export function FinalProjectLessonView({
  course,
  lesson,
  lessonBody,
  submission,
}: {
  course: CourseWithModules
  lesson: LessonWithProgress
  lessonBody: string
  submission: ProjectSubmission | null
}) {
  const courseTitle = course.title || 'Untitled course'
  const lessonTitle = lesson.title || 'Final Project'
  const backHref = courseHref(course.id) ?? `/courses/${course.id}`

  return (
    <DashboardPageShell
      title={lessonTitle}
      description={`${courseTitle} · Final project`}
      backHref={backHref}
      backLabel="Course"
      breadcrumbs={[
        { label: 'Courses', href: '/courses' },
        { label: courseTitle, href: backHref },
        { label: lessonTitle },
      ]}
      maxWidth="3xl"
    >
      <div className="mb-4">
        <Button variant="ghost" size="sm" asChild className="-ml-2">
          <Link href={backHref}>
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to course
          </Link>
        </Button>
      </div>

      <Card className="border-primary/20 shadow-sm">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-xl">
            <Award className="h-6 w-6 text-primary shrink-0" />
            {lessonTitle}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-8">
          {lessonBody.trim() ? (
            <section className="lesson-prose max-w-[65ch]">
              <LessonMarkdown content={lessonBody} />
            </section>
          ) : (
            <p className="text-sm text-muted-foreground">
              Project instructions will appear here when published.
            </p>
          )}

          <section className="rounded-lg border border-dashed p-4 sm:p-6 space-y-4 bg-muted/10">
            <h2 className="text-sm font-semibold uppercase tracking-wide">
              Your submission
            </h2>
            <FinalProjectSubmissionSection
              courseId={course.id}
              lessonId={lesson.id}
              lessonTitle={lessonTitle}
              submission={submission}
              canSubmit
              variant="file_only"
            />
          </section>
        </CardContent>
      </Card>
    </DashboardPageShell>
  )
}
