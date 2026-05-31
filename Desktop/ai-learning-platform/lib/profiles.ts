import type { SupabaseClient, User } from '@supabase/supabase-js'
import type { AccountSettings, UserRole } from '@/lib/types'

type ProfileInsert = {
  id: string
  full_name: string | null
  email?: string | null
  role: UserRole
}

export type EnsureProfileResult = {
  ok: boolean
  existed: boolean
  created: boolean
}

function getFullName(user: User): string | null {
  const value =
    user.user_metadata?.full_name ??
    user.user_metadata?.name ??
    user.user_metadata?.display_name

  return typeof value === 'string' && value.trim() ? value.trim() : null
}

function buildProfileInsert(user: User, includeEmail: boolean): ProfileInsert {
  const row: ProfileInsert = {
    id: user.id,
    full_name: getFullName(user),
    role: 'student',
  }

  if (includeEmail) {
    row.email = user.email ?? null
  }

  return row
}

function isDuplicateKeyError(error: { code?: string } | null): boolean {
  return error?.code === '23505'
}

function isMissingColumnError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false
  if (error.code === '42703' || error.code === 'PGRST204') return true
  const message = error.message?.toLowerCase() ?? ''
  return message.includes('column') && message.includes('does not exist')
}

function isRlsOrPermissionError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false
  if (error.code === '42501' || error.code === 'PGRST301') return true
  const message = error.message?.toLowerCase() ?? ''
  return message.includes('row-level security') || message.includes('permission denied')
}

async function profileExists(
  supabase: SupabaseClient,
  userId: string
): Promise<boolean> {
  const { data, error } = await supabase
    .from('profiles')
    .select('id')
    .eq('id', userId)
    .maybeSingle()

  if (error) {
    if (isRlsOrPermissionError(error)) {
      return false
    }
    console.warn('[profiles] could not check existing profile:', {
      userId,
      code: error.code,
      message: error.message,
    })
    return false
  }

  return !!data?.id
}

async function insertProfile(
  supabase: SupabaseClient,
  user: User,
  includeEmail: boolean
): Promise<{ ok: boolean; error: { code?: string; message?: string } | null }> {
  const { error } = await supabase
    .from('profiles')
    .insert(buildProfileInsert(user, includeEmail))

  if (!error) {
    return { ok: true, error: null }
  }

  if (isDuplicateKeyError(error)) {
    return { ok: true, error: null }
  }

  return { ok: false, error }
}

export function normalizeRole(role: unknown): UserRole {
  return role === 'admin' ? 'admin' : 'student'
}

export async function getUserRole(
  supabase: SupabaseClient,
  userId: string
): Promise<UserRole | null> {
  const { data, error } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', userId)
    .maybeSingle()

  if (error) {
    console.error('[profiles] failed to fetch role:', error)
    return null
  }

  if (!data) return null
  return normalizeRole(data.role)
}

export function isAdminRole(role: UserRole | null | undefined): boolean {
  return role === 'admin'
}

/**
 * Ensures a profiles row exists for the auth user.
 * Never throws — signup/auth must continue even if insert is blocked (e.g. no session yet).
 */
export async function ensureUserProfile(
  supabase: SupabaseClient,
  user: User | null
): Promise<EnsureProfileResult> {
  const noop: EnsureProfileResult = { ok: true, existed: false, created: false }

  if (!user?.id) return noop

  try {
    if (await profileExists(supabase, user.id)) {
      return { ok: true, existed: true, created: false }
    }

    let result = await insertProfile(supabase, user, true)

    if (!result.ok && isMissingColumnError(result.error)) {
      result = await insertProfile(supabase, user, false)
    }

    if (result.ok) {
      return { ok: true, existed: false, created: true }
    }

    if (await profileExists(supabase, user.id)) {
      return { ok: true, existed: true, created: false }
    }

    if (isRlsOrPermissionError(result.error)) {
      console.warn(
        '[profiles] profile not created yet (likely no session or missing RLS INSERT policy). Signup/auth continues.',
        { userId: user.id, code: result.error?.code, message: result.error?.message }
      )
    } else {
      console.warn('[profiles] failed to ensure user profile (signup continues):', {
        userId: user.id,
        code: result.error?.code,
        message: result.error?.message,
      })
    }

    return { ok: false, existed: false, created: false }
  } catch (err) {
    console.warn('[profiles] unexpected error ensuring profile (signup continues):', err)
    return { ok: false, existed: false, created: false }
  }
}

export async function fetchAccountSettings(
  supabase: SupabaseClient
): Promise<{ data: AccountSettings | null; error?: string }> {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()

  if (authError) {
    return { data: null, error: authError.message }
  }

  if (!user?.email) {
    return { data: null, error: 'Not signed in' }
  }

  let { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('id, full_name, role, avatar_url')
    .eq('id', user.id)
    .maybeSingle()

  if (profileError && isMissingColumnError(profileError)) {
    const fallback = await supabase
      .from('profiles')
      .select('id, full_name, role')
      .eq('id', user.id)
      .maybeSingle()
    profile = fallback.data
      ? { ...fallback.data, avatar_url: null }
      : null
    profileError = fallback.error
  }

  if (profileError) {
    console.error('[profiles] failed to fetch profile:', profileError)
    return { data: null, error: profileError.message }
  }

  if (!profile) {
    await ensureUserProfile(supabase, user)

    const refetch = await supabase
      .from('profiles')
      .select('id, full_name, role, avatar_url')
      .eq('id', user.id)
      .maybeSingle()

    profile = refetch.data
    if (refetch.error && isMissingColumnError(refetch.error)) {
      const fallback = await supabase
        .from('profiles')
        .select('id, full_name, role')
        .eq('id', user.id)
        .maybeSingle()
      profile = fallback.data
        ? { ...fallback.data, avatar_url: null }
        : null
    } else if (refetch.error) {
      return { data: null, error: refetch.error.message }
    }
  }

  if (!profile) {
    return {
      data: {
        id: user.id,
        email: user.email,
        full_name: getFullName(user),
        avatar_url:
          typeof user.user_metadata?.avatar_url === 'string'
            ? user.user_metadata.avatar_url
            : null,
        role: 'student',
      },
    }
  }

  const avatarFromMetadata =
    typeof user.user_metadata?.avatar_url === 'string'
      ? user.user_metadata.avatar_url
      : null

  return {
    data: {
      id: user.id,
      email: user.email,
      full_name: profile.full_name ?? getFullName(user),
      avatar_url: profile.avatar_url ?? avatarFromMetadata,
      role: normalizeRole(profile.role),
    },
  }
}

export async function updateProfileFullName(
  supabase: SupabaseClient,
  userId: string,
  fullName: string
): Promise<{ success: boolean; error?: string }> {
  const trimmed = fullName.trim()

  const { error: profileError } = await supabase
    .from('profiles')
    .update({ full_name: trimmed || null })
    .eq('id', userId)

  if (profileError) {
    console.error('[profiles] failed to update profile:', profileError)
    return { success: false, error: profileError.message }
  }

  const { error: authError } = await supabase.auth.updateUser({
    data: { full_name: trimmed || null },
  })

  if (authError) {
    console.error('[profiles] failed to sync auth metadata:', authError)
    return { success: false, error: authError.message }
  }

  return { success: true }
}

export async function updateProfileAvatarUrl(
  supabase: SupabaseClient,
  userId: string,
  avatarUrl: string | null
): Promise<{ success: boolean; error?: string }> {
  const { error: profileError } = await supabase
    .from('profiles')
    .update({ avatar_url: avatarUrl })
    .eq('id', userId)

  if (profileError) {
    if (isMissingColumnError(profileError)) {
      return {
        success: false,
        error:
          'Avatar storage is not configured yet. Run the profile-avatars migration in Supabase.',
      }
    }
    console.error('[profiles] failed to update avatar_url:', profileError)
    return { success: false, error: profileError.message }
  }

  const { error: authError } = await supabase.auth.updateUser({
    data: { avatar_url: avatarUrl },
  })

  if (authError) {
    console.error('[profiles] failed to sync avatar auth metadata:', authError)
    return { success: false, error: authError.message }
  }

  return { success: true }
}
