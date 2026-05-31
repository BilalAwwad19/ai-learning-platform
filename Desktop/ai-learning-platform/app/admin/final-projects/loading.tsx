import { AdminSectionSkeleton } from '@/components/admin/lazy/admin-section-skeleton'

export default function AdminFinalProjectsLoading() {
  return (
    <div className="p-4 md:p-6 space-y-6">
      <div className="h-8 w-64 rounded-md bg-muted animate-pulse" />
      <div className="h-4 w-80 max-w-full rounded-md bg-muted animate-pulse" />
      <AdminSectionSkeleton rows={8} />
    </div>
  )
}
