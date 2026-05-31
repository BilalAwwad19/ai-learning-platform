'use client'

import { AdminClientGuard } from '@/components/admin-client-guard'
import { AdminNavbar } from '@/components/admin/admin-navbar'
import { AdminSidebar } from '@/components/admin-sidebar'
import { MainWithBackNav } from '@/components/main-with-back-nav'

/** Persistent admin chrome; page content swaps inside the guard without remounting shell. */
export function AdminShell({
  children,
  serverVerified = true,
}: {
  children: React.ReactNode
  serverVerified?: boolean
}) {
  return (
    <div className="flex h-screen overflow-hidden bg-background">
      <AdminSidebar />
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <AdminNavbar />
        <MainWithBackNav>
          <AdminClientGuard serverVerified={serverVerified}>
            {children}
          </AdminClientGuard>
        </MainWithBackNav>
      </div>
    </div>
  )
}
