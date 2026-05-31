'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { CheckCircle2, Clock, Download, Loader2, Upload } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { submitFinalProjectAction } from '@/lib/final-project-actions'
import { getSubmissionDownloadUrlAction } from '@/lib/final-project-actions'
import {
  ALLOWED_SUBMISSION_EXTENSIONS,
  getSubmissionFileName,
  SUBMISSION_ACCEPT_ATTRIBUTE,
} from '@/lib/final-projects'
import {
  canStudentUploadSubmission,
  getSubmissionDisplayLabel,
} from '@/lib/final-project-submission'
import { notify } from '@/lib/notify'
import { ds } from '@/lib/design-system'
import { cn } from '@/lib/utils'
import type { ProjectSubmission } from '@/lib/types'

type SubmitVariant = 'full' | 'file_only'

export function FinalProjectSubmissionSection({
  courseId,
  lessonId,
  lessonTitle,
  submission,
  canSubmit,
  variant = 'full',
  showInlineMessages = true,
}: {
  courseId: string
  lessonId?: string
  lessonTitle?: string
  submission: ProjectSubmission | null
  canSubmit: boolean
  variant?: SubmitVariant
  showInlineMessages?: boolean
}) {
  const router = useRouter()
  const [title, setTitle] = useState(
    submission?.title ?? lessonTitle ?? ''
  )
  const [description, setDescription] = useState(submission?.description ?? '')
  const [file, setFile] = useState<File | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [downloading, setDownloading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)

  const canUpload = canSubmit && canStudentUploadSubmission(submission)
  const fileOnly = variant === 'file_only'

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!canUpload) return

    setError(null)
    setSuccess(false)
    setIsSubmitting(true)

    const formData = new FormData()
    formData.set('title', (fileOnly ? lessonTitle : title) ?? 'Final Project')
    formData.set('description', fileOnly ? '' : description)
    if (lessonId) {
      formData.set('lesson_id', lessonId)
    }
    if (!file) {
      const msg = 'Please attach your project file.'
      setError(msg)
      notify.error('File required', msg)
      setIsSubmitting(false)
      return
    }
    formData.set('file', file)

    const result = await submitFinalProjectAction(courseId, formData)
    setIsSubmitting(false)

    if (!result.success) {
      setError(result.error ?? 'Submission failed')
      notify.error('Submission failed', result.error)
      return
    }

    setSuccess(true)
    setFile(null)
    notify.success('Project submitted', 'Your final project is pending review.')
    router.refresh()
  }

  const handleDownload = async () => {
    if (!submission?.file_url?.trim()) {
      notify.error(
        'Download unavailable',
        'No file is attached to this submission yet.'
      )
      return
    }
    setDownloading(true)
    const { url, error: downloadError } = await getSubmissionDownloadUrlAction(
      submission.id
    )
    setDownloading(false)
    if (downloadError || !url) {
      notify.error('Download failed', downloadError)
      return
    }
    window.open(url, '_blank', 'noopener,noreferrer')
  }

  if (submission) {
    const displayLabel = getSubmissionDisplayLabel(submission)
    const hasFile = Boolean(submission.file_url?.trim())
    const fileName = hasFile
      ? getSubmissionFileName(submission.file_url)
      : null

    return (
      <div className="space-y-4">
        <div
          className={cn(
            'flex flex-col gap-3 rounded-lg border p-4 sm:flex-row sm:items-center sm:justify-between',
            displayLabel === 'Reviewed'
              ? 'border-green-200 bg-green-50/80 dark:border-green-900 dark:bg-green-950/30'
              : 'border-amber-200 bg-amber-50/80 dark:border-amber-900 dark:bg-amber-950/30'
          )}
        >
          <div className="flex items-start gap-3">
            {displayLabel === 'Reviewed' ? (
              <CheckCircle2 className="h-5 w-5 shrink-0 text-green-600 dark:text-green-400" />
            ) : (
              <Clock className="h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
            )}
            <div>
              <p className="font-medium">{displayLabel}</p>
              <p className="text-sm text-muted-foreground">
                {displayLabel === 'Reviewed'
                  ? 'Your instructor has reviewed this submission.'
                  : 'Your project is queued for review.'}
              </p>
              {fileName ? (
                <p className="mt-1 text-sm text-muted-foreground truncate max-w-md">
                  File: {fileName}
                </p>
              ) : (
                <p className={cn('mt-1 text-sm', ds.alert.warning, 'inline-block px-2 py-1')}>
                  No project file on record. Contact your instructor if you need to re-upload.
                </p>
              )}
            </div>
          </div>
          <Badge
            variant="secondary"
            className={cn(
              displayLabel === 'Reviewed'
                ? 'bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-300'
                : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
            )}
          >
            {displayLabel}
          </Badge>
        </div>

        {submission.grade !== null ? (
          <p className="text-sm">
            <span className="font-medium">Grade:</span> {submission.grade}/100
          </p>
        ) : null}

        {submission.feedback ? (
          <div className={cn(ds.surface.insetSoft, 'p-3')}>
            <p className={cn(ds.typography.labelCaps, 'mb-1')}>
              Instructor feedback
            </p>
            <p className="text-sm whitespace-pre-line">{submission.feedback}</p>
          </div>
        ) : null}

        {hasFile ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleDownload}
            disabled={downloading}
          >
            {downloading ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Download className="mr-2 h-4 w-4" />
            )}
            Download file
          </Button>
        ) : null}
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className={cn(ds.surface.insetSoft, 'p-3')}>
        <p className="text-sm font-medium">Not submitted yet</p>
        <p className="text-sm text-muted-foreground mt-0.5">
          Attach your project file below when you are ready to send it for review.
        </p>
      </div>
      {!fileOnly && (
        <>
          <div className="space-y-2">
            <Label htmlFor={`project-title-${courseId}`}>Project title</Label>
            <Input
              id={`project-title-${courseId}`}
              value={title}
              onChange={(e) => {
                setTitle(e.target.value)
                setSuccess(false)
              }}
              placeholder="e.g. Student Management System"
              required
              disabled={isSubmitting || !canUpload}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor={`project-description-${courseId}`}>
              Project description
            </Label>
            <textarea
              id={`project-description-${courseId}`}
              value={description}
              onChange={(e) => {
                setDescription(e.target.value)
                setSuccess(false)
              }}
              placeholder="Summarize what you built…"
              rows={4}
              disabled={isSubmitting || !canUpload}
              className="flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
            />
          </div>
        </>
      )}

      <div className="space-y-2">
        <Label htmlFor={`project-file-${courseId}`}>Project file</Label>
        <Input
          id={`project-file-${courseId}`}
          type="file"
          accept={SUBMISSION_ACCEPT_ATTRIBUTE}
          onChange={(e) => {
            setFile(e.target.files?.[0] ?? null)
            setSuccess(false)
          }}
          disabled={isSubmitting || !canUpload}
          required
        />
        <p className="text-xs text-muted-foreground">
          PDF, ZIP, DOC, images — max 15 MB ({ALLOWED_SUBMISSION_EXTENSIONS.join(', ')})
        </p>
      </div>

      {!canSubmit && (
        <p className="text-sm text-muted-foreground">
          Sign in and enroll to submit your final project.
        </p>
      )}

      {showInlineMessages && error ? (
        <p className="text-sm text-destructive bg-destructive/10 rounded-md px-3 py-2">
          {error}
        </p>
      ) : null}

      {showInlineMessages && success ? (
        <p className="text-sm text-green-700 dark:text-green-400 bg-green-50 dark:bg-green-950/30 rounded-md px-3 py-2 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          Submission saved successfully.
        </p>
      ) : null}

      <Button
        type="submit"
        className={ds.buttonPrimary}
        disabled={isSubmitting || !canUpload}
      >
        {isSubmitting ? (
          <>
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Uploading…
          </>
        ) : (
          <>
            <Upload className="mr-2 h-4 w-4" />
            Submit project
          </>
        )}
      </Button>
    </form>
  )
}
