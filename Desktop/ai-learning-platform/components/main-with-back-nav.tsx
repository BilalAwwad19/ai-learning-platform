'use client'

import { BackNavigationProvider } from '@/components/back-navigation-context'

/** Provides back-navigation context for dashboard/admin shells. */
export function MainWithBackNav({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <BackNavigationProvider>
      <main className="flex-1 flex flex-col min-h-0 overflow-hidden">
        <div className="flex-1 min-h-0 overflow-y-auto flex flex-col">
          {children}
        </div>
      </main>
    </BackNavigationProvider>
  )
}
