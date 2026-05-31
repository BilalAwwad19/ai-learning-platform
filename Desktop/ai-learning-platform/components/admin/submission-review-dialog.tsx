'use client'

import Link from 'next/link'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Download, Loader2 } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  getSubmissionDownloadUrlAction,
  reviewProjectSubmissionAction,
} from '@/lib/final-project-actions'
import {
  adminStatusBadgeClass,
  getAdminSubmissionStatusLabel,
  type AdminSubmissionRow,
} from '@/lib/final-projects-admin'
import { getSubmissionFileName } from '@/lib/final-projects'
import { notify } from '@/lib/notify'
import { cn } from '@/lib/utils'

function formatDate(value: string) {
  try {
    return new Date(value).toLocaleString(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short',
    })
  } catch {
    return value
  }
}

export function SubmissionReviewDialog({
  submission,
  open,
  onOpenChange,
}: {
  submission: AdminSubmissionRow
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const router = useRouter()
  const [feedback, setFeedback] = useState(submission.feedback ?? '')
  const [grade, setGrade] = useState(
    submission.grade !== null ? String(submission.grade) : ''
  )
  const [isSaving, setIsSaving] = useState(false)
  const [downloading, setDownloading] = useState(false)

  const statusLabel = getAdminSubmissionStatusLabel(submission)
  const fileName = submission.file_url
    ? getSubmissionFileName(submission.file_url)
    : null

  const handleDownload = async () => {
    setDownloading(true)
    const { url, error } = await getSubmissionDownloadUrlAction(submission.id)
    setDownloading(false)
    if (error || !url) {
      notify.error('Download failed', error)
      return
    }
    window.open(url, '_blank', 'noopener,noreferrer')
  }

  const handleMarkReviewed = async () => {
    const gradeTrimmed = grade.trim()
    if (gradeTrimmed === '') {
      notify.error('Grade required', 'Enter a grade from 0 to 100 before marking as reviewed.')
      return
    }

    const gradeNum = Number.parseInt(gradeTrimmed, 10)
    if (!Number.isFinite(gradeNum) || gradeNum < 0 || gradeNum > 100) {
      notify.error('Invalid grade', 'Grade must be a number between 0 and 100.')
      return
    }

    setIsSaving(true)
    const result = await reviewProjectSubmissionAction({
      submissionId: submission.id,
      courseId: submission.course_id,
      status: 'reviewed',
      feedback,
      grade: gradeNum,
    })
    setIsSaving(false)

    if (!result.success) {
      notify.error('Could not save review', result.error)
      return
    }

    notify.success('Marked as reviewed', 'The student can see their grade and feedback.')
    onOpenChange(false)
    router.refresh()
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-start justify-between gap-3">
            <div>
              <DialogTitle>{submission.title || 'Final project'}</DialogTitle>
              <DialogDescription className="mt-1">
                {submission.course_title ?? 'Course'} · Submitted{' '}
                {formatDate(submission.created_at)}
              </DialogDescription>
            </div>
            <Badge
              variant="secondary"
              className={cn('shrink-0', adminStatusBadgeClass(statusLabel))}
            >
              {statusLabel}
            </Badge>
          </div>
        </DialogHeader>

        <div className="space-y-5 py-2">
          <section className="rounded-lg border bg-muted/20 p-4 space-y-2 text-sm">
            <p>
              <span className="font-medium text-foreground">Student:</span>{' '}
              {submission.student_name ?? 'Unknown'}
            </p>
            {submission.student_email ? (
              <p className="text-muted-foreground">{submission.student_email}</p>
            ) : null}
            <p>
              <span className="font-medium text-foreground">Course:</span>{' '}
              {submission.course_title ?? submission.course_id}
            </p>
          </section>

          {submission.description ? (
            <section className="space-y-1">
              <p className="text-sm font-medium">Project description</p>
              <p className="text-sm text-muted-foreground whitespace-pre-line rounded-md border bg-background p-3">
                {submission.description}
              </p>
            </section>
          ) : null}

          {fileName ? (
            <section className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between rounded-lg border p-4">
              <div className="min-w-0">
                <p className="text-sm font-medium">Submitted file</p>
                <p className="text-sm text-muted-foreground truncate">{fileName}</p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleDownload}
                disabled={downloading || !submission.file_url}
              >
                {downloading ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Download className="mr-2 h-4 w-4" />
                )}
                Download
              </Button>
            </section>
          ) : null}

          <div className="space-y-2">
            <Label htmlFor="admin-grade">Grade (0–100)</Label>
            <Input
              id="admin-grade"
              type="number"
              min={0}
              max={100}
              required
              value={grade}
              onChange={(e) => setGrade(e.target.value)}
              placeholder="e.g. 85"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="admin-feedback">Feedback</Label>
            <Textarea
              id="admin-feedback"
              value={feedback}
              onChange={(e) => setFeedback(e.target.value)}
              rows={5}
              placeholder="Comments for the student…"
            />
          </div>
        </div>

        <DialogFooter className="gap-2 sm:flex-row sm:justify-between">
          <Button type="button" variant="ghost" asChild>
            <Link href={`/admin/final-projects/submissions/${submission.id}`}>
              Open full page
            </Link>
          </Button>
          <div className="flex gap-2 justify-end">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isSaving}
          >
            Cancel
          </Button>
          <Button type="button" onClick={handleMarkReviewed} disabled={isSaving}>
            {isSaving ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Saving…
              </>
            ) : (
              'Mark as Reviewed'
            )}
          </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
