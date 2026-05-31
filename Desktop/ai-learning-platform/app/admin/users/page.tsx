import { DashboardPageShell } from '@/components/dashboard-page-shell'
import { LazyUsersManager } from '@/components/admin/lazy/admin-lazy-chunks'
import { fetchAdminProfiles } from '@/lib/admin-data'
import { createClient } from '@/lib/supabase/server'

export default async function AdminUsersPage() {
  const supabase = await createClient()
  const { data: users, error } = await fetchAdminProfiles(supabase)

  return (
    <DashboardPageShell
      title="Users"
      description="Manage roles, enrollments, and learning progress"
      showBack={false}
    >
      {error && (
        <p className="text-sm text-destructive bg-destructive/10 rounded-md px-3 py-2">
          {error}
        </p>
      )}

      <LazyUsersManager users={users} />
    </DashboardPageShell>
  )
}
