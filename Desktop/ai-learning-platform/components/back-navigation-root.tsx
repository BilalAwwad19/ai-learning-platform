'use client'

import type { ReactNode } from 'react'
import { BackNavigationProvider } from '@/components/back-navigation-context'

/** Global back-navigation context for dashboard and admin shells. */
export function BackNavigationRoot({ children }: { children: ReactNode }) {
  return <BackNavigationProvider>{children}</BackNavigationProvider>
}
