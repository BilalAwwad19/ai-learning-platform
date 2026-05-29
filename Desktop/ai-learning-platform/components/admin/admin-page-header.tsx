'use client'

import {
  DashboardPageHeader,
  type DashboardPageHeaderProps,
} from '@/components/dashboard-page-header'

/** @deprecated Use DashboardPageHeader — kept for existing admin imports. */
export function AdminPageHeader(props: DashboardPageHeaderProps) {
  return <DashboardPageHeader {...props} />
}

export type { DashboardPageHeaderProps }
