import { DashboardPageShell } from '@/components/dashboard-page-shell'
import { LazyAdminSettingsPanel } from '@/components/admin/lazy/admin-lazy-chunks'
import { fetchAccountSettings } from '@/lib/profiles'
import { createClient } from '@/lib/supabase/server'

export default async function AdminSettingsPage() {
  const supabase = await createClient()
  const { data: account, error } = await fetchAccountSettings(supabase)

  if (error || !account) {
    return (
      <DashboardPageShell
        title="Administration settings"
        description="Configure your platform and administrator account"
        showBack={false}
      >
        <p className="text-sm text-destructive">
          {error ?? 'Could not load your account. Please sign in again.'}
        </p>
      </DashboardPageShell>
    )
  }

  if (account.role !== 'admin') {
    return (
      <DashboardPageShell title="Administration settings" showBack={false}>
        <p className="text-sm text-destructive">
          Administrator access is required.
        </p>
      </DashboardPageShell>
    )
  }

  return (
    <DashboardPageShell
      title="Administration settings"
      description="Configure your platform, users, courses, AI tutor, and security preferences"
      showBack={false}
      className="space-y-8"
    >
      <LazyAdminSettingsPanel account={account} />
    </DashboardPageShell>
  )
}
