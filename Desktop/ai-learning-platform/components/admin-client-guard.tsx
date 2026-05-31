'use client'

import { useEffect } from 'react'
import { useAuth } from '@/components/auth-provider'
import { useSafeRouter } from '@/hooks/use-safe-router'

export function AdminClientGuard({
  children,
  serverVerified = false,
}: {
  children: React.ReactNode
  /** When true (middleware + layout already verified admin), avoid blocking the page slot on auth SWR. */
  serverVerified?: boolean
}) {
  const { router, safeReplace } = useSafeRouter()
  const { isAdmin, isLoading } = useAuth()

  useEffect(() => {
    if (!isLoading && !isAdmin && router) {
      safeReplace('/dashboard')
    }
  }, [isAdmin, isLoading, router, safeReplace])

  if (isLoading && !serverVerified) {
    return (
      <div className="p-6 text-sm text-muted-foreground" aria-live="polite">
        Loading admin workspace…
      </div>
    )
  }

  if (!isLoading && !isAdmin) {
    return null
  }

  return <>{children}</>
}
