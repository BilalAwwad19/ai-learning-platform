import type { ReactNode } from 'react'
import {
  DashboardPageHeader,
  type DashboardPageHeaderProps,
} from '@/components/dashboard-page-header'
import { cn } from '@/lib/utils'

type DashboardPageShellProps = DashboardPageHeaderProps & {
  children: ReactNode
  className?: string
  /** Constrain content width (default: full width). */
  maxWidth?: 'none' | '5xl' | '4xl' | '3xl'
}

const maxWidthClass = {
  none: '',
  '5xl': 'max-w-5xl mx-auto',
  '4xl': 'max-w-4xl mx-auto',
  '3xl': 'max-w-3xl mx-auto',
} as const

export function DashboardPageShell({
  children,
  className,
  maxWidth = 'none',
  ...headerProps
}: DashboardPageShellProps) {
  return (
    <div
      className={cn(
        'p-4 md:p-6 space-y-6 w-full min-w-0',
        maxWidthClass[maxWidth],
        className
      )}
    >
      <DashboardPageHeader {...headerProps} />
      {children}
    </div>
  )
}
