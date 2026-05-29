'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { CheckCircle2, Loader2, Upload } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { ALLOWED_SUBMISSION_EXTENSIONS } from '@/lib/final-projects'
import { submitFinalProjectAction } from '@/lib/final-project-actions'
import { notify } from '@/lib/notify'
import type { ProjectSubmission } from '@/lib/types'

export function FinalProjectSubmissionForm({
  courseId,
  existing,
  canEdit,
  showInlineMessages = false,
}: {
  courseId: string
  existing: ProjectSubmission | null
  canEdit: boolean
  showInlineMessages?: boolean
}) {
  const router = useRouter()
  const [title, setTitle] = useState(existing?.title ?? '')
  const [description, setDescription] = useState(existing?.description ?? '')
  const [file, setFile] = useState<File | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!canEdit) return

    setError(null)
    setSuccess(false)
    setIsSubmitting(true)

    const formData = new FormData()
    formData.set('title', title)
    formData.set('description', description)
    if (file) {
      formData.set('file', file)
    } else if (!existing) {
      const msg = 'Please attach your project file.'
      setError(msg)
      notify.error('File required', msg)
      setIsSubmitting(false)
      return
    }

    const result = await submitFinalProjectAction(courseId, formData)
    setIsSubmitting(false)

    if (!result.success) {
      setError(result.error ?? 'Submission failed')
      notify.error('Submission failed', result.error)
      return
    }

    setSuccess(true)
    setFile(null)
    notify.success(
      existing ? 'Project updated' : 'Project submitted',
      'Your final project has been saved successfully.'
    )
    router.refresh()
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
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
          disabled={isSubmitting || !canEdit}
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor={`project-description-${courseId}`}>
          Project description
        </Label>
        <Textarea
          id={`project-description-${courseId}`}
          value={description}
          onChange={(e) => {
            setDescription(e.target.value)
            setSuccess(false)
          }}
          placeholder="Summarize what you built and how it works…"
          rows={4}
          disabled={isSubmitting || !canEdit}
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor={`project-file-${courseId}`}>
          {existing ? 'Replace file (optional)' : 'Project file'}
        </Label>
        <Input
          id={`project-file-${courseId}`}
          type="file"
          accept=".pdf,.zip,.doc,.docx,application/pdf,application/zip,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          onChange={(e) => {
            setFile(e.target.files?.[0] ?? null)
            setSuccess(false)
          }}
          disabled={isSubmitting || !canEdit}
          required={!existing && !file}
        />
        <p className="text-xs text-muted-foreground">
          PDF, ZIP, or DOC — max 15 MB
        </p>
      </div>

      {showInlineMessages && error && (
        <p className="text-sm text-destructive bg-destructive/10 rounded-md px-3 py-2">
          {error}
        </p>
      )}

      {showInlineMessages && success && (
        <p className="text-sm text-green-700 dark:text-green-400 bg-green-50 dark:bg-green-950/30 rounded-md px-3 py-2 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          Submission saved successfully.
        </p>
      )}

      <Button type="submit" disabled={isSubmitting || !canEdit} className="w-full sm:w-auto">
        {isSubmitting ? (
          <>
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Uploading…
          </>
        ) : (
          <>
            <Upload className="mr-2 h-4 w-4" />
            {existing ? 'Update submission' : 'Submit project'}
          </>
        )}
      </Button>
    </form>
  )
}
