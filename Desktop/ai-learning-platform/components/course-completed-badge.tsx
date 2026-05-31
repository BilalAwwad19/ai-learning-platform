import { Award, Lock } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'

export function CourseCompletedBadge({
  className,
}: {
  className?: string
}) {
  return (
    <Badge
      variant="secondary"
      className={cn(
        'gap-1 bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-300',
        className
      )}
    >
      <Award className="h-3.5 w-3.5" />
      Course Completed
    </Badge>
  )
}

export function CourseLockedBadge({
  reason,
  className,
}: {
  reason?: string
  className?: string
}) {
  return (
    <Badge
      variant="secondary"
      className={cn(
        'gap-1 bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200',
        className
      )}
      title={reason}
    >
      <Lock className="h-3.5 w-3.5" />
      Completion locked
    </Badge>
  )
}
