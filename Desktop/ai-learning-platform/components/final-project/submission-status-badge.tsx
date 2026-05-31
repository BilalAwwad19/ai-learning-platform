import { Badge } from '@/components/ui/badge'
import type { ProjectSubmission, ProjectSubmissionStatus } from '@/lib/types'
import { getSubmissionDisplayLabel } from '@/lib/final-project-submission'
import { cn } from '@/lib/utils'

const labels: Record<ProjectSubmissionStatus, string> = {
  submitted: 'Pending Review',
  pending: 'Pending Review',
  reviewed: 'Reviewed',
  approved: 'Approved',
  rejected: 'Rejected',
}

const styles: Record<ProjectSubmissionStatus, string> = {
  submitted: 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300',
  pending: 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300',
  reviewed: 'bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-300',
  approved: 'bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-300',
  rejected: 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300',
}

export function SubmissionStatusBadge({
  status,
  submission,
  className,
}: {
  status: ProjectSubmissionStatus
  submission?: ProjectSubmission | null
  className?: string
}) {
  const label = submission
    ? getSubmissionDisplayLabel(submission)
    : labels[status]

  const styleKey =
    submission && label === 'Reviewed'
      ? 'reviewed'
      : status === 'submitted' || status === 'pending'
        ? 'pending'
        : status

  return (
    <Badge variant="secondary" className={cn(styles[styleKey], className)}>
      {label}
    </Badge>
  )
}
