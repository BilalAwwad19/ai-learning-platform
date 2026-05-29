'use client'

import { createContext, useContext, useMemo } from 'react'
import { useAccountSettings } from '@/hooks/use-data'
import type { AccountSettings, UserRole } from '@/lib/types'

interface AuthContextValue {
  account: AccountSettings | null
  role: UserRole
  isAdmin: boolean
  isLoading: boolean
  error: Error | undefined
}

const AuthContext = createContext<AuthContextValue>({
  account: null,
  role: 'student',
  isAdmin: false,
  isLoading: true,
  error: undefined,
})

function normalizeSwrError(error: unknown): Error | undefined {
  if (!error) return undefined
  if (error instanceof Error) return error
  return new Error(typeof error === 'string' ? error : 'Failed to load account')
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const { data: account, error: rawError, isLoading } = useAccountSettings()
  const error = normalizeSwrError(rawError)

  const value = useMemo<AuthContextValue>(
    () => ({
      account: account ?? null,
      role: account?.role ?? 'student',
      isAdmin: account?.role === 'admin',
      isLoading,
      error,
    }),
    [account, error, isLoading]
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  return useContext(AuthContext)
}
