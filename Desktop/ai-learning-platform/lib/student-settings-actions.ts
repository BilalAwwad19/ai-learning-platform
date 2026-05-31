'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { updateProfileFullName } from '@/lib/profiles'
import {
  removeProfileAvatar,
  uploadProfileAvatar,
  type ProfileAvatarActionResult,
} from '@/lib/profile-avatar-server'

async function requireSignedInUser() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { supabase: null, userId: null, error: 'Not signed in' }
  return { supabase, userId: user.id, error: null }
}

export async function updateStudentProfileAction(
  fullName: string
): Promise<ProfileAvatarActionResult> {
  const { supabase, userId, error } = await requireSignedInUser()
  if (!supabase || !userId) return { success: false, error: error ?? 'Unauthorized' }
  const result = await updateProfileFullName(supabase, userId, fullName)
  if (result.success) revalidatePath('/settings')
  return result
}

export async function uploadStudentAvatarAction(
  formData: FormData
): Promise<ProfileAvatarActionResult> {
  const { supabase, userId, error } = await requireSignedInUser()
  if (!supabase || !userId) return { success: false, error: error ?? 'Unauthorized' }
  const result = await uploadProfileAvatar(supabase, userId, formData)
  if (result.success) revalidatePath('/settings')
  return result
}

export async function removeStudentAvatarAction(): Promise<ProfileAvatarActionResult> {
  const { supabase, userId, error } = await requireSignedInUser()
  if (!supabase || !userId) return { success: false, error: error ?? 'Unauthorized' }
  const result = await removeProfileAvatar(supabase, userId)
  if (result.success) revalidatePath('/settings')
  return result
}
