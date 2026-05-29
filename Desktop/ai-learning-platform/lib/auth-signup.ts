import type { SupabaseClient, User as SupabaseUser } from '@supabase/supabase-js'
import { ensureUserProfile } from '@/lib/profiles'
import type { User } from '@/lib/types'

export interface SignUpResult {
  user: User | null
  error?: string
  /** True when Supabase returned a session (user can use the app immediately). */
  sessionCreated: boolean
  /** True when account exists but email must be confirmed before sign-in. */
  confirmationRequired: boolean
}

function mapAuthUser(user: SupabaseUser): User {
  return {
    id: user.id,
    email: user.email!,
    full_name: user.user_metadata?.full_name || null,
    avatar_url: user.user_metadata?.avatar_url || null,
    created_at: user.created_at,
    updated_at: user.updated_at || user.created_at,
  }
}

function getEmailRedirectUrl(): string | undefined {
  if (typeof window === 'undefined') return undefined
  return `${window.location.origin}/auth/callback`
}

export async function signUpWithProfile(
  supabase: SupabaseClient,
  email: string,
  password: string,
  fullName?: string
): Promise<SignUpResult> {
  const { data, error } = await supabase.auth.signUp({
    email: email.trim(),
    password,
    options: {
      data: {
        full_name: fullName?.trim() || null,
      },
      emailRedirectTo: getEmailRedirectUrl(),
    },
  })

  if (error) {
    return {
      user: null,
      sessionCreated: false,
      confirmationRequired: false,
      error: error.message,
    }
  }

  const authUser = data.user
  const sessionCreated = !!data.session

  if (authUser) {
    await ensureUserProfile(supabase, authUser)
  }

  const confirmationRequired = !!authUser && !sessionCreated

  return {
    user: authUser ? mapAuthUser(authUser) : null,
    sessionCreated,
    confirmationRequired,
  }
}
