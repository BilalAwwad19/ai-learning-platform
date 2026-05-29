'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Loader2 } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { reviewProjectSubmissionAction } from '@/lib/final-project-actions'
import { notify } from '@/lib/notify'
import type {
  ProjectSubmissionStatus,
  ProjectSubmissionWithStudent,
} from '@/lib/types'

export function SubmissionReviewDialog({
  submission,
  open,
  onOpenChange,
}: {
  submission: ProjectSubmissionWithStudent & { course_title?: string | null }
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const router = useRouter()
  const [status, setStatus] = useState<ProjectSubmissionStatus>(submission.status)
  const [feedback, setFeedback] = useState(submission.feedback ?? '')
  const [grade, setGrade] = useState(
    submission.grade !== null ? String(submission.grade) : ''
  )
  const [isSaving, setIsSaving] = useState(false)

  const handleSave = async () => {
    setIsSaving(true)
    const gradeNum =
      grade.trim() === '' ? null : Number.parseInt(grade, 10)

    const result = await reviewProjectSubmissionAction({
      submissionId: submission.id,
      courseId: submission.course_id,
      status,
      feedback,
      grade: gradeNum,
    })
    setIsSaving(false)

    if (!result.success) {
      notify.error('Could not save review', result.error)
      return
    }

    notify.success('Review saved')
    onOpenChange(false)
    router.refresh()
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Review submission</DialogTitle>
          <DialogDescription>
            {submission.student_name ?? 'Student'} — {submission.title}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {submission.description && (
            <p className="text-sm text-muted-foreground whitespace-pre-line">
              {submission.description}
            </p>
          )}

          <div className="space-y-2">
            <Label>Status</Label>
            <Select
              value={status}
              onValueChange={(v) =>
                setStatus(v as ProjectSubmissionStatus)
              }
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="submitted">Submitted</SelectItem>
                <SelectItem value="reviewed">Reviewed</SelectItem>
                <SelectItem value="approved">Approved</SelectItem>
                <SelectItem value="rejected">Rejected</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="grade">Grade (0–100)</Label>
            <Input
              id="grade"
              type="number"
              min={0}
              max={100}
              placeholder="Optional"
              value={grade}
              onChange={(e) => setGrade(e.target.value)}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="feedback">Feedback</Label>
            <Textarea
              id="feedback"
              value={feedback}
              onChange={(e) => setFeedback(e.target.value)}
              rows={4}
              placeholder="Comments for the student…"
            />
          </div>
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isSaving}
          >
            Cancel
          </Button>
          <Button type="button" onClick={handleSave} disabled={isSaving}>
            {isSaving ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : null}
            Save review
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
