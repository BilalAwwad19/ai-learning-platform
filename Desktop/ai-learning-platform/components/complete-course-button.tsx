'use client'

/** UI LAYER — invokes completeCourseAction only. Completion rules live server-side. */

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Award, CheckCircle2, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { completeCourseAction } from '@/lib/course-completion-actions'
import { ds } from '@/lib/design-system'
import { notify } from '@/lib/notify'
import { cn } from '@/lib/utils'
import type { CourseCompletionStatus } from '@/lib/types'

export function CompleteCourseButton({
  courseId,
  completion,
  variant = 'default',
  className,
}: {
  courseId: string
  completion: CourseCompletionStatus
  variant?: 'default' | 'outline'
  className?: string
}) {
  const router = useRouter()
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleComplete = async () => {
    if (!completion.canComplete) return

    setIsSubmitting(true)
    setError(null)

    const result = await completeCourseAction(courseId)
    setIsSubmitting(false)

    if (!result.success) {
      const msg = result.error ?? 'Could not complete course'
      setError(msg)
      notify.error('Course not completed', msg)
      return
    }

    notify.success('Course completed', 'Congratulations on finishing this course!')
    router.refresh()
  }

  return (
    <div className={className}>
      <Button
        type="button"
        variant={variant}
        className={ds.buttonPrimary}
        disabled={!completion.canComplete || isSubmitting}
        onClick={handleComplete}
      >
        {isSubmitting ? (
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
        ) : (
          <CheckCircle2 className="mr-2 h-4 w-4" />
        )}
        {completion.isCourseCompleted
          ? 'Course completed'
          : completion.canComplete
            ? 'Mark course complete'
            : 'Complete course'}
      </Button>
      {completion.isCourseCompleted ? (
        <Button variant="outline" className={cn('mt-3', ds.buttonSecondary)} asChild>
          <Link href={`/certificates/${courseId}`}>
            <Award className="mr-2 h-4 w-4" />
            View certificate
          </Link>
        </Button>
      ) : null}
      {error && (
        <p className="mt-2 text-sm text-destructive">{error}</p>
      )}
    </div>
  )
}
