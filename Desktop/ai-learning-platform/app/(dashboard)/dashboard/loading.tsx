import { CourseGridSkeleton, PageHeaderSkeleton, StatCardsSkeleton } from '@/components/page-skeleton'

export default function DashboardLoading() {
  return (
    <div className="p-6 space-y-8">
      <PageHeaderSkeleton />
      <StatCardsSkeleton count={3} />
      <CourseGridSkeleton count={3} />
    </div>
  )
}
