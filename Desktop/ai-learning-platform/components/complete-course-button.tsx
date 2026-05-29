'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { CheckCircle2, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { completeCourseAction } from '@/lib/course-completion-actions'
import { notify } from '@/lib/notify'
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
        disabled={!completion.canComplete || isSubmitting}
        onClick={handleComplete}
      >
        {isSubmitting ? (
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
        ) : (
          <CheckCircle2 className="mr-2 h-4 w-4" />
        )}
        {completion.canComplete ? 'Complete course' : 'Complete course'}
      </Button>
      {error && (
        <p className="mt-2 text-sm text-destructive">{error}</p>
      )}
    </div>
  )
}
