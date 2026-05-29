'use client'

import { ArrowLeft } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useBackNavigation } from '@/hooks/use-back-navigation'
import { cn } from '@/lib/utils'
import type { BackNavigationState } from '@/lib/back-navigation'

type BackButtonProps = {
  className?: string
  label?: string
  showLabel?: boolean
  onClick?: () => void
  /** Optional overrides (otherwise resolved from route + context). */
  backHref?: string | null
  backLabel?: string
} & Partial<Pick<BackNavigationState, 'breadcrumbs' | 'title'>>

export function BackButton({
  className,
  label,
  showLabel = true,
  onClick,
  backHref,
  backLabel,
  breadcrumbs,
  title,
}: BackButtonProps) {
  const { goBack, nav } = useBackNavigation({
    backHref,
    backLabel,
    breadcrumbs,
    title,
  })

  const ariaLabel = label ?? nav?.backLabel ?? 'Back'

  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      onClick={onClick ?? goBack}
      className={cn(
        'h-10 min-h-10 px-3 gap-2 text-muted-foreground hover:text-foreground -ml-2 shrink-0',
        className
      )}
      aria-label={`Back — ${ariaLabel}`}
    >
      <ArrowLeft className="h-5 w-5 shrink-0" aria-hidden />
      {showLabel && (
        <span className="text-sm font-medium hidden sm:inline">Back</span>
      )}
    </Button>
  )
}
