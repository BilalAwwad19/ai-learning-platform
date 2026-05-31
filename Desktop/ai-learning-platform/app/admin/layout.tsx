import { AdminShell } from '@/components/admin/admin-shell'

/** Auth and role checks run in Supabase middleware for /admin; shell stays mounted across navigations. */
export default function AdminLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return <AdminShell serverVerified>{children}</AdminShell>
}
