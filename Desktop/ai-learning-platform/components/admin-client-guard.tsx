'use client'

import { useEffect } from 'react'
import { useAuth } from '@/components/auth-provider'
import { useSafeRouter } from '@/hooks/use-safe-router'

export function AdminClientGuard({
  children,
}: {
  children: React.ReactNode
}) {
  const { router, safeReplace } = useSafeRouter()
  const { isAdmin, isLoading } = useAuth()

  useEffect(() => {
    if (!isLoading && !isAdmin && router) {
      safeReplace('/dashboard')
    }
  }, [isAdmin, isLoading, router, safeReplace])

  if (isLoading) {
    return (
      <div className="p-6 text-sm text-muted-foreground" aria-live="polite">
        Loading admin workspace…
      </div>
    )
  }

  if (!isAdmin) {
    return null
  }

  return <>{children}</>
}
