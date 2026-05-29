'use client'

import { useCallback, useMemo } from 'react'
import { usePathname } from 'next/navigation'
import { useBackNavigationOverride } from '@/components/back-navigation-context'
import { useSafeRouter } from '@/hooks/use-safe-router'
import {
  canGoBackInApp,
  getFallbackForPath,
  mergeBackNavigation,
  normalizePathname,
  resolveBackNavigation,
  shouldShowBackButton,
  type BackNavigationState,
} from '@/lib/back-navigation'

export function useBackNavigation(
  props?: Partial<BackNavigationState>
) {
  const { router, safePush, safeBack } = useSafeRouter()
  const pathnameRaw = usePathname()
  const pathname = pathnameRaw ? normalizePathname(pathnameRaw) : '/'
  const { override: contextOverride } = useBackNavigationOverride()

  const breadcrumbsKey = JSON.stringify(props?.breadcrumbs ?? null)

  const mergedOverride = useMemo(
    () => ({ ...contextOverride, ...props }),
    [
      contextOverride,
      props?.backHref,
      props?.backLabel,
      props?.title,
      breadcrumbsKey,
    ]
  )

  const nav = useMemo(
    () =>
      mergeBackNavigation(
        resolveBackNavigation(pathname),
        mergedOverride,
        pathname
      ),
    [pathname, mergedOverride]
  )

  const fallback = getFallbackForPath(pathname)
  const showBack = shouldShowBackButton(pathname)

  const goBack = useCallback(() => {
    if (!router) return

    if (canGoBackInApp()) {
      safeBack()
      return
    }

    const target = nav?.backHref ?? fallback
    safePush(target)
  }, [nav?.backHref, fallback, router, safeBack, safePush])

  return {
    nav,
    goBack,
    showBack,
    fallback,
  }
}
