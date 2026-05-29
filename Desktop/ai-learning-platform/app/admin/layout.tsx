import { redirect } from 'next/navigation'
import { AdminClientGuard } from '@/components/admin-client-guard'
import { AdminSidebar } from '@/components/admin-sidebar'
import { AdminNavbar } from '@/components/admin/admin-navbar'
import { MainWithBackNav } from '@/components/main-with-back-nav'
import { verifyAdminAccess } from '@/lib/rbac'
import { createClient } from '@/lib/supabase/server'

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login?redirect=/admin')
  }

  const isAdmin = await verifyAdminAccess(supabase)
  if (!isAdmin) {
    redirect('/dashboard')
  }

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      <AdminSidebar />
      <div className="flex-1 flex flex-col overflow-hidden min-w-0">
        <AdminNavbar />
        <MainWithBackNav>
          <AdminClientGuard>{children}</AdminClientGuard>
        </MainWithBackNav>
      </div>
    </div>
  )
}
