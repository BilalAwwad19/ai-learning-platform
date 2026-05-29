import { createClient } from '@/lib/supabase/client'
import type { AuthResponse, User } from '@/lib/types'

// Sign up with email and password (creates profile when auth user exists)
export async function signUp(
  email: string,
  password: string,
  fullName?: string
): Promise<AuthResponse & { sessionCreated?: boolean; confirmationRequired?: boolean }> {
  const supabase = createClient()
  const { signUpWithProfile } = await import('@/lib/auth-signup')
  const result = await signUpWithProfile(supabase, email, password, fullName)

  return {
    user: result.user,
    error: result.error,
    sessionCreated: result.sessionCreated,
    confirmationRequired: result.confirmationRequired,
  }
}

// Sign in with email and password
export async function signIn(
  email: string,
  password: string
): Promise<AuthResponse> {
  const supabase = createClient()

  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  })

  if (error) {
    return { user: null, error: error.message }
  }

  if (data.user) {
    const { ensureUserProfile } = await import('@/lib/profiles')
    await ensureUserProfile(supabase, data.user)
  }

  const user: User | null = data.user
    ? {
        id: data.user.id,
        email: data.user.email!,
        full_name: data.user.user_metadata?.full_name || null,
        avatar_url: data.user.user_metadata?.avatar_url || null,
        created_at: data.user.created_at,
        updated_at: data.user.updated_at || data.user.created_at,
      }
    : null

  return { user }
}

// Sign out
export async function signOut(): Promise<{ error?: string }> {
  const supabase = createClient()

  const { error } = await supabase.auth.signOut()

  if (error) {
    return { error: error.message }
  }

  return {}
}

// Get current user
export async function getCurrentUser(): Promise<User | null> {
  const supabase = createClient()

  const { data: { user } } = await supabase.auth.getUser()

  if (!user) return null

  return {
    id: user.id,
    email: user.email!,
    full_name: user.user_metadata?.full_name || null,
    avatar_url: user.user_metadata?.avatar_url || null,
    created_at: user.created_at,
    updated_at: user.updated_at || user.created_at,
  }
}

// Sign in with OAuth provider
export async function signInWithProvider(
  provider: 'google' | 'github'
): Promise<{ error?: string }> {
  const supabase = createClient()

  const { error } = await supabase.auth.signInWithOAuth({
    provider,
    options: {
      redirectTo: `${window.location.origin}/auth/callback`,
    },
  })

  if (error) {
    return { error: error.message }
  }

  return {}
}
