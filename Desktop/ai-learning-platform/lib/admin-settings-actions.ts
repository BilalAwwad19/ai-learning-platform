'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { verifyAdminAccess } from '@/lib/rbac'
import { updateProfileFullName } from '@/lib/profiles'
import {
  removeProfileAvatar,
  uploadProfileAvatar,
} from '@/lib/profile-avatar-server'
import type { AdminActionResult } from '@/lib/admin-actions'

async function requireAdmin(): Promise<{
  supabase: Awaited<ReturnType<typeof createClient>> | null
  userId: string | null
  error: string | null
}> {
  const supabase = await createClient()
  const isAdmin = await verifyAdminAccess(supabase)
  if (!isAdmin) {
    return { supabase: null, userId: null, error: 'Admin access required' }
  }

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return { supabase: null, userId: null, error: 'Not signed in' }
  }

  return { supabase, userId: user.id, error: null }
}

export async function updateAdminProfileAction(
  fullName: string
): Promise<AdminActionResult> {
  const { supabase, userId, error } = await requireAdmin()
  if (!supabase || !userId) {
    return { success: false, error: error ?? 'Unauthorized' }
  }

  const result = await updateProfileFullName(supabase, userId, fullName)
  if (!result.success) {
    return { success: false, error: result.error }
  }

  revalidatePath('/admin/settings')
  return { success: true }
}

export async function uploadAdminAvatarAction(
  formData: FormData
): Promise<AdminActionResult & { avatarUrl?: string }> {
  const { supabase, userId, error } = await requireAdmin()
  if (!supabase || !userId) {
    return { success: false, error: error ?? 'Unauthorized' }
  }

  const result = await uploadProfileAvatar(supabase, userId, formData)
  if (result.success) {
    revalidatePath('/admin/settings')
  }
  return result
}

export async function removeAdminAvatarAction(): Promise<AdminActionResult> {
  const { supabase, userId, error } = await requireAdmin()
  if (!supabase || !userId) {
    return { success: false, error: error ?? 'Unauthorized' }
  }

  return removeProfileAvatar(supabase, userId)
}

export async function updateAdminPasswordAction(
  password: string
): Promise<AdminActionResult> {
  const { supabase, error } = await requireAdmin()
  if (!supabase) {
    return { success: false, error: error ?? 'Unauthorized' }
  }

  if (password.length < 8) {
    return { success: false, error: 'Password must be at least 8 characters' }
  }

  const { error: updateError } = await supabase.auth.updateUser({ password })

  if (updateError) {
    return { success: false, error: updateError.message }
  }

  return { success: true }
}

export async function signOutAllSessionsAction(): Promise<void> {
  const { supabase, error } = await requireAdmin()
  if (!supabase) {
    throw new Error(error ?? 'Unauthorized')
  }

  const { error: signOutError } = await supabase.auth.signOut({
    scope: 'global',
  })

  if (signOutError) {
    throw new Error(signOutError.message)
  }

  redirect('/login')
}
