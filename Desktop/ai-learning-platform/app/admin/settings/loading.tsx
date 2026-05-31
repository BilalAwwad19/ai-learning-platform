import { AdminSettingsSkeleton } from '@/components/admin/lazy/admin-section-skeleton'

export default function AdminSettingsLoading() {
  return (
    <div className="p-4 md:p-6 space-y-6">
      <div className="space-y-2">
        <div className="h-8 w-64 rounded-md bg-muted animate-pulse" />
        <div className="h-4 w-96 max-w-full rounded-md bg-muted animate-pulse" />
      </div>
      <AdminSettingsSkeleton />
    </div>
  )
}
