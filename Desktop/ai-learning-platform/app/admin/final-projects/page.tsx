import { DashboardPageShell } from '@/components/dashboard-page-shell'
import { LazyFinalProjectsAdminView } from '@/components/admin/lazy/admin-lazy-chunks'
import { fetchAllSubmissionsAdmin } from '@/lib/final-projects'
import { createClient } from '@/lib/supabase/server'

export default async function AdminFinalProjectsPage() {
  const supabase = await createClient()
  const submissions = await fetchAllSubmissionsAdmin(supabase)

  return (
    <DashboardPageShell
      title="Final Projects"
      description="Review student capstone submissions, assign grades, and provide feedback."
      showBack={false}
      breadcrumbs={[
        { label: 'Admin', href: '/admin' },
        { label: 'Final projects' },
      ]}
    >
      <LazyFinalProjectsAdminView submissions={submissions} />
    </DashboardPageShell>
  )
}
