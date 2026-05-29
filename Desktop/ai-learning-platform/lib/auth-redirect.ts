import type { UserRole } from '@/lib/types'
import { isAdminRole } from '@/lib/profiles'

const AUTH_PATHS = ['/login', '/signup']

/**
 * Resolves where to send a user after sign-in.
 * Admins always land on /admin (or a safe admin subpath).
 * Students never receive /admin, even via ?redirect=.
 */
export function getPostLoginPath(
  role: UserRole | null,
  requested?: string | null
): string {
  const path = requested?.trim() || ''

  if (isAdminRole(role)) {
    if (path.startsWith('/admin')) {
      return path
    }
    return '/admin'
  }

  if (path.startsWith('/admin')) {
    return '/dashboard'
  }

  if (
    path &&
    !AUTH_PATHS.includes(path) &&
    path.startsWith('/')
  ) {
    return path
  }

  return '/dashboard'
}
