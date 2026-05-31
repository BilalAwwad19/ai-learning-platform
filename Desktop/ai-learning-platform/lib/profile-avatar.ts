export const AVATARS_BUCKET = 'avatars'

export const AVATAR_MAX_BYTES = 2 * 1024 * 1024

export const AVATAR_ALLOWED_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
] as const

export type AvatarMimeType = (typeof AVATAR_ALLOWED_MIME_TYPES)[number]

const MIME_TO_EXT: Record<AvatarMimeType, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
}

export function isAllowedAvatarMimeType(type: string): type is AvatarMimeType {
  return (AVATAR_ALLOWED_MIME_TYPES as readonly string[]).includes(type)
}

export function avatarExtensionForMime(type: AvatarMimeType): string {
  return MIME_TO_EXT[type]
}

export function buildAvatarStoragePath(userId: string, mimeType: AvatarMimeType): string {
  return `${userId}/avatar.${avatarExtensionForMime(mimeType)}`
}

export function validateAvatarFile(file: File): string | null {
  if (!isAllowedAvatarMimeType(file.type)) {
    return 'Only JPG, PNG, and WebP images are allowed.'
  }

  if (file.size <= 0) {
    return 'Please choose an image file.'
  }

  if (file.size > AVATAR_MAX_BYTES) {
    return 'Image must be 2 MB or smaller.'
  }

  return null
}

export function formatAvatarMaxSizeLabel(): string {
  return '2 MB'
}

/** Extract `{userId}/avatar.{ext}` from a Supabase public avatar URL. */
export function extractAvatarStoragePathFromUrl(avatarUrl: string): string | null {
  try {
    const url = new URL(avatarUrl)
    const marker = `/storage/v1/object/public/${AVATARS_BUCKET}/`
    const idx = url.pathname.indexOf(marker)
    if (idx === -1) return null

    const path = decodeURIComponent(url.pathname.slice(idx + marker.length).replace(/^\/+/, ''))
    return path || null
  } catch {
    return null
  }
}
