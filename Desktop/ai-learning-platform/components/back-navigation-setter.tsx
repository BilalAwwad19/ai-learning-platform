'use client'

import { useEffect, useMemo } from 'react'
import type { BackBreadcrumb, BackNavigationState } from '@/lib/back-navigation'
import { useBackNavigationOverride } from '@/components/back-navigation-context'

export function BackNavigationSetter({
  backHref,
  backLabel,
  title,
  breadcrumbs,
}: Partial<BackNavigationState>) {
  const { setOverride } = useBackNavigationOverride()

  const breadcrumbsKey = useMemo(
    () => JSON.stringify(breadcrumbs ?? []),
    [breadcrumbs]
  )

  useEffect(() => {
    const override: Partial<BackNavigationState> = {}
    if (backHref !== undefined) override.backHref = backHref
    if (backLabel !== undefined) override.backLabel = backLabel
    if (title !== undefined) override.title = title
    if (breadcrumbs !== undefined) {
      override.breadcrumbs = breadcrumbs as BackBreadcrumb[]
    }

    if (Object.keys(override).length > 0) {
      setOverride(override)
    } else {
      setOverride(null)
    }

    return () => setOverride(null)
  }, [setOverride, backHref, backLabel, title, breadcrumbsKey])

  return null
}
