'use client'

import type { ReactNode } from 'react'
import { BackButton } from '@/components/back-button'
import { DashboardBreadcrumbs } from '@/components/dashboard-breadcrumbs'
import { useBackNavigation } from '@/hooks/use-back-navigation'
import type { BackBreadcrumb } from '@/lib/back-navigation'
import { ds } from '@/lib/design-system'
import { cn } from '@/lib/utils'

export type DashboardPageHeaderProps = {
  title: string
  description?: string
  actions?: ReactNode
  /** Force show/hide back control (default: auto from route). */
  showBack?: boolean
  backHref?: string | null
  backLabel?: string
  breadcrumbs?: BackBreadcrumb[]
  className?: string
}

export function DashboardPageHeader({
  title,
  description,
  actions,
  showBack,
  backHref,
  backLabel,
  breadcrumbs,
  className,
}: DashboardPageHeaderProps) {
  const { nav, showBack: autoShowBack } = useBackNavigation({
    title,
    backHref,
    backLabel,
    breadcrumbs,
  })

  const displayBack = showBack ?? autoShowBack
  const crumbs = breadcrumbs ?? nav?.breadcrumbs ?? []

  return (
    <header className={cn('space-y-3 min-w-0', className)}>
      {displayBack && nav && (
        <div className="flex items-center gap-2 min-h-11 min-w-0">
          <BackButton backHref={backHref} backLabel={backLabel} breadcrumbs={crumbs} />
          <DashboardBreadcrumbs items={crumbs} className="min-w-0 flex-1" />
        </div>
      )}

      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h1 className={cn(ds.typography.pageTitle, "truncate")}>{title}</h1>
          {description && (
            <p className={cn(ds.typography.description, "mt-1")}>
              {description}
            </p>
          )}
        </div>
        {actions && (
          <div className="flex shrink-0 flex-wrap gap-2">{actions}</div>
        )}
      </div>
    </header>
  )
}
