import { AdminCurriculumSkeleton } from '@/components/admin/lazy/admin-section-skeleton'

export default function AdminCourseDetailLoading() {
  return (
    <div className="p-4 md:p-6 space-y-8">
      <div className="space-y-2">
        <div className="h-8 w-72 rounded-md bg-muted animate-pulse" />
        <div className="h-4 w-96 max-w-full rounded-md bg-muted animate-pulse" />
      </div>
      <div className="space-y-4">
        <div className="h-6 w-32 rounded-md bg-muted animate-pulse" />
        <div className="h-24 w-full rounded-lg bg-muted animate-pulse" />
      </div>
      <AdminCurriculumSkeleton />
    </div>
  )
}
