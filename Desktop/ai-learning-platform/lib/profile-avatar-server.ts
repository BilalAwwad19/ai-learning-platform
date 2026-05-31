import type { SupabaseClient } from '@supabase/supabase-js'
import {
  AVATARS_BUCKET,
  buildAvatarStoragePath,
  extractAvatarStoragePathFromUrl,
  isAllowedAvatarMimeType,
  validateAvatarFile,
} from '@/lib/profile-avatar'
import { updateProfileAvatarUrl } from '@/lib/profiles'

export type ProfileAvatarActionResult = {
  success: boolean
  error?: string
  avatarUrl?: string
}

async function removeExistingAvatarFiles(
  supabase: SupabaseClient,
  userId: string
): Promise<void> {
  const { data: files } = await supabase.storage.from(AVATARS_BUCKET).list(userId)
  if (!files?.length) return

  const paths = files
    .filter((file) => file.name)
    .map((file) => `${userId}/${file.name}`)

  if (paths.length > 0) {
    await supabase.storage.from(AVATARS_BUCKET).remove(paths)
  }
}

export async function uploadProfileAvatar(
  supabase: SupabaseClient,
  userId: string,
  formData: FormData
): Promise<ProfileAvatarActionResult> {
  const file = formData.get('avatar')
  if (!(file instanceof File)) {
    return { success: false, error: 'Please choose an image file.' }
  }

  const validationError = validateAvatarFile(file)
  if (validationError) {
    return { success: false, error: validationError }
  }

  if (!isAllowedAvatarMimeType(file.type)) {
    return { success: false, error: 'Only JPG, PNG, and WebP images are allowed.' }
  }

  const storagePath = buildAvatarStoragePath(userId, file.type)

  await removeExistingAvatarFiles(supabase, userId)

  const { error: uploadError } = await supabase.storage
    .from(AVATARS_BUCKET)
    .upload(storagePath, file, {
      cacheControl: '3600',
      upsert: true,
      contentType: file.type,
    })

  if (uploadError) {
    console.error('[profile-avatar] upload:', uploadError)
    return {
      success: false,
      error: uploadError.message.includes('Bucket not found')
        ? 'Storage bucket "avatars" is not configured. Run the profile-avatars migration in Supabase.'
        : uploadError.message,
    }
  }

  const {
    data: { publicUrl },
  } = supabase.storage.from(AVATARS_BUCKET).getPublicUrl(storagePath)

  const cacheBustedUrl = `${publicUrl}?v=${Date.now()}`

  const result = await updateProfileAvatarUrl(supabase, userId, cacheBustedUrl)
  if (!result.success) {
    await supabase.storage.from(AVATARS_BUCKET).remove([storagePath])
    return { success: false, error: result.error }
  }

  return { success: true, avatarUrl: cacheBustedUrl }
}

export async function removeProfileAvatar(
  supabase: SupabaseClient,
  userId: string
): Promise<ProfileAvatarActionResult> {
  const { data: profile, error: profileFetchError } = await supabase
    .from('profiles')
    .select('avatar_url')
    .eq('id', userId)
    .maybeSingle()

  if (profileFetchError) {
    console.error('[profile-avatar] fetch:', profileFetchError)
    return { success: false, error: profileFetchError.message }
  }

  const avatarUrl =
    typeof profile?.avatar_url === 'string' ? profile.avatar_url : null

  if (avatarUrl) {
    const storagePath = extractAvatarStoragePathFromUrl(avatarUrl)
    if (storagePath) {
      const { error: storageError } = await supabase.storage
        .from(AVATARS_BUCKET)
        .remove([storagePath])

      if (storageError) {
        console.warn('[profile-avatar] storage delete failed:', storageError.message)
      }
    } else {
      await removeExistingAvatarFiles(supabase, userId)
    }
  } else {
    await removeExistingAvatarFiles(supabase, userId)
  }

  const result = await updateProfileAvatarUrl(supabase, userId, null)
  if (!result.success) {
    return { success: false, error: result.error }
  }

  return { success: true }
}
