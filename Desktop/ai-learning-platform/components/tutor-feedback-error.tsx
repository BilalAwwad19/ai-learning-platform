'use client'

import { AlertCircle } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { ds } from '@/lib/design-system'
import { cn } from '@/lib/utils'

const DEFAULT_MESSAGE =
  "We couldn't load tutor feedback right now. Your answer wasn't lost — try submitting again in a moment."

export function TutorFeedbackError({
  message = DEFAULT_MESSAGE,
  onRetry,
  onDismiss,
  className,
}: {
  message?: string
  onRetry?: () => void
  onDismiss?: () => void
  className?: string
}) {
  return (
    <div
      className={cn(
        ds.surface.insetSoft,
        'flex flex-col gap-3 p-4 text-sm',
        className
      )}
      role="alert"
    >
      <div className="flex gap-3">
        <AlertCircle
          className="h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400"
          aria-hidden
        />
        <div className="space-y-1">
          <p className="font-medium text-foreground">Tutor unavailable</p>
          <p className="text-muted-foreground leading-relaxed">{message}</p>
        </div>
      </div>
      {(onRetry || onDismiss) && (
        <div className="flex flex-wrap gap-2 pl-8">
          {onRetry ? (
            <Button type="button" size="sm" variant="secondary" onClick={onRetry}>
              Try again
            </Button>
          ) : null}
          {onDismiss ? (
            <Button type="button" size="sm" variant="ghost" onClick={onDismiss}>
              Dismiss
            </Button>
          ) : null}
        </div>
      )}
    </div>
  )
}
