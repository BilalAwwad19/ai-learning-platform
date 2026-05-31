'use client'

import { BackNavigationProvider } from '@/components/back-navigation-context'
import { ds } from '@/lib/design-system'
import { cn } from '@/lib/utils'

/** Scrollable main area; wraps page slot so back-nav context reaches client headers. */
export function MainWithBackNav({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <main className="flex-1 flex flex-col min-h-0 overflow-hidden">
      <BackNavigationProvider>
        <div
          className={cn(
            'flex-1 min-h-0 overflow-y-auto flex flex-col',
            ds.pageEnter
          )}
        >
          {children}
        </div>
      </BackNavigationProvider>
    </main>
  )
}
