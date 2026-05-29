import { CheckCircle2, Circle, XCircle } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { CourseCompletionStatus } from '@/lib/types'

function CheckItem({
  done,
  label,
  detail,
}: {
  done: boolean
  label: string
  detail?: string
}) {
  return (
    <li className="flex items-start gap-3 text-sm">
      {done ? (
        <CheckCircle2 className="h-5 w-5 shrink-0 text-green-600" />
      ) : (
        <Circle className="h-5 w-5 shrink-0 text-muted-foreground" />
      )}
      <div>
        <p className={cn('font-medium', !done && 'text-muted-foreground')}>
          {label}
        </p>
        {detail && (
          <p className="text-xs text-muted-foreground mt-0.5">{detail}</p>
        )}
      </div>
    </li>
  )
}

export function CourseCompletionChecklist({
  status,
  className,
}: {
  status: CourseCompletionStatus
  className?: string
}) {
  return (
    <div
      className={cn(
        'rounded-lg border bg-muted/20 p-4 space-y-3',
        className
      )}
    >
      <p className="text-sm font-semibold">Course completion requirements</p>
      <ul className="space-y-3">
        <CheckItem
          done={status.allLessonsCompleted}
          label="All lessons completed"
          detail={
            status.totalLessons > 0
              ? `${status.completedLessons} of ${status.totalLessons} lessons`
              : 'No lessons in this course'
          }
        />
        <CheckItem
          done={status.finalProjectSubmitted}
          label="Final project submitted"
        />
        {status.sequenceApplies && (
          <CheckItem
            done={status.previousCourseCompleted}
            label="Previous course completed"
            detail={
              status.previousCourseTitle
                ? status.previousCourseTitle
                : undefined
            }
          />
        )}
      </ul>
      {!status.canComplete && status.message && (
        <p className="text-sm text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 rounded-md px-3 py-2 flex items-start gap-2">
          <XCircle className="h-4 w-4 shrink-0 mt-0.5" />
          {status.message}
        </p>
      )}
      {status.canComplete && (
        <p className="text-sm text-green-700 dark:text-green-400 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4" />
          All requirements met — you can complete this course.
        </p>
      )}
    </div>
  )
}
