import { Badge } from '@/components/ui/badge'
import type { ProjectSubmissionStatus } from '@/lib/types'
import { cn } from '@/lib/utils'

const labels: Record<ProjectSubmissionStatus, string> = {
  submitted: 'Submitted',
  reviewed: 'Reviewed',
  approved: 'Approved',
  rejected: 'Rejected',
}

const styles: Record<ProjectSubmissionStatus, string> = {
  submitted: 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300',
  reviewed: 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300',
  approved: 'bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-300',
  rejected: 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300',
}

export function SubmissionStatusBadge({
  status,
  className,
}: {
  status: ProjectSubmissionStatus
  className?: string
}) {
  return (
    <Badge variant="secondary" className={cn(styles[status], className)}>
      {labels[status]}
    </Badge>
  )
}
