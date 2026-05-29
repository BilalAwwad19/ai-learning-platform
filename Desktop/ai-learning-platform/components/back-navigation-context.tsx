'use client'

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import type { BackNavigationState } from '@/lib/back-navigation'

type BackNavigationOverride = Partial<BackNavigationState>

type BackNavigationContextValue = {
  override: BackNavigationOverride | null
  setOverride: (value: BackNavigationOverride | null) => void
}

const BackNavigationContext = createContext<BackNavigationContextValue | null>(
  null
)

export function BackNavigationProvider({ children }: { children: ReactNode }) {
  const [override, setOverrideState] = useState<BackNavigationOverride | null>(
    null
  )

  const setOverride = useCallback((value: BackNavigationOverride | null) => {
    setOverrideState(value)
  }, [])

  const value = useMemo(
    () => ({ override, setOverride }),
    [override, setOverride]
  )

  return (
    <BackNavigationContext.Provider value={value}>
      {children}
    </BackNavigationContext.Provider>
  )
}

export function useBackNavigationOverride() {
  const ctx = useContext(BackNavigationContext)
  if (!ctx) {
    throw new Error(
      'useBackNavigationOverride must be used within BackNavigationProvider'
    )
  }
  return ctx
}
