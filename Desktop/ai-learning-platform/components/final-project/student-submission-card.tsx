'use client'

import { useState } from 'react'
import { Download, Loader2 } from 'lucide-react'
import { SubmissionStatusBadge } from '@/components/final-project/submission-status-badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { getSubmissionDownloadUrlAction } from '@/lib/final-project-actions'
import { notify } from '@/lib/notify'
import { fileNameFromStoragePath } from '@/lib/final-projects'
import type { ProjectSubmission } from '@/lib/types'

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

export function StudentSubmissionCard({
  submission,
}: {
  submission: ProjectSubmission
}) {
  const [downloading, setDownloading] = useState(false)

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

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-4 space-y-0">
        <CardTitle className="text-lg">Your submission</CardTitle>
        <SubmissionStatusBadge status={submission.status} />
      </CardHeader>
      <CardContent className="space-y-4">
        <div>
          <p className="font-medium">{submission.title}</p>
          {submission.description && (
            <p className="mt-1 text-sm text-muted-foreground whitespace-pre-line">
              {submission.description}
            </p>
          )}
        </div>

        <div className="flex flex-wrap gap-3 text-sm text-muted-foreground">
          <span>Submitted {formatDate(submission.created_at)}</span>
          {submission.file_url && (
            <span className="truncate max-w-[200px]">
              {fileNameFromStoragePath(submission.file_url)}
            </span>
          )}
        </div>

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

        {submission.grade !== null && (
          <p className="text-sm">
            <span className="font-medium">Grade:</span> {submission.grade}/100
          </p>
        )}

        {submission.feedback && (
          <div className="rounded-lg border bg-muted/30 p-3">
            <p className="text-xs font-medium uppercase text-muted-foreground mb-1">
              Instructor feedback
            </p>
            <p className="text-sm whitespace-pre-line">{submission.feedback}</p>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
