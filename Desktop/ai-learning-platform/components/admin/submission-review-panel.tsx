'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Download, Loader2 } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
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

export function SubmissionReviewPanel({
  submission,
}: {
  submission: AdminSubmissionRow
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
      notify.error('Grade required', 'Enter a grade from 0 to 100.')
      return
    }
    const gradeNum = Number.parseInt(gradeTrimmed, 10)
    if (!Number.isFinite(gradeNum) || gradeNum < 0 || gradeNum > 100) {
      notify.error('Invalid grade', 'Grade must be between 0 and 100.')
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

    notify.success('Marked as reviewed')
    router.refresh()
    router.push('/admin/final-projects')
  }

  return (
    <div className="grid gap-6 lg:grid-cols-2 max-w-5xl">
      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-3">
          <CardTitle>Submission</CardTitle>
          <Badge
            variant="secondary"
            className={cn(adminStatusBadgeClass(statusLabel))}
          >
            {statusLabel}
          </Badge>
        </CardHeader>
        <CardContent className="space-y-4 text-sm">
          <div>
            <p className="font-medium">{submission.title || 'Final project'}</p>
            {submission.description ? (
              <p className="mt-2 text-muted-foreground whitespace-pre-line">
                {submission.description}
              </p>
            ) : null}
          </div>
          {fileName ? (
            <div className="flex items-center justify-between gap-3 rounded-lg border p-3">
              <span className="truncate text-muted-foreground">{fileName}</span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleDownload}
                disabled={downloading}
              >
                {downloading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Download className="h-4 w-4" />
                )}
              </Button>
            </div>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Student</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-sm">
          <p className="font-medium">{submission.student_name ?? 'Unknown'}</p>
          <p className="text-muted-foreground">
            {submission.student_email ?? 'No email on file'}
          </p>
          <p>
            <span className="font-medium">Course:</span>{' '}
            {submission.course_title ?? submission.course_id}
          </p>
        </CardContent>
      </Card>

      <Card className="lg:col-span-2">
        <CardHeader>
          <CardTitle>Grade & feedback</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="panel-grade">Grade (0–100)</Label>
            <Input
              id="panel-grade"
              type="number"
              min={0}
              max={100}
              value={grade}
              onChange={(e) => setGrade(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="panel-feedback">Feedback</Label>
            <Textarea
              id="panel-feedback"
              value={feedback}
              onChange={(e) => setFeedback(e.target.value)}
              rows={6}
            />
          </div>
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
        </CardContent>
      </Card>
    </div>
  )
}
