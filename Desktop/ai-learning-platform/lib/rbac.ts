import type { SupabaseClient } from '@supabase/supabase-js'
import { getUserRole, isAdminRole } from '@/lib/profiles'
import type { UserRole } from '@/lib/types'

export { isAdminRole }

export async function getSessionRole(
  supabase: SupabaseClient
): Promise<{ userId: string | null; role: UserRole | null }> {
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return { userId: null, role: null }
  }

  const role = await getUserRole(supabase, user.id)
  return { userId: user.id, role }
}

/** Server-side: returns true only when the current user is an admin. */
export async function verifyAdminAccess(
  supabase: SupabaseClient
): Promise<boolean> {
  const { role } = await getSessionRole(supabase)
  return isAdminRole(role)
}
