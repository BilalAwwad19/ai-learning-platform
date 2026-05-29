import { CourseGridSkeleton, PageHeaderSkeleton } from '@/components/page-skeleton'

export default function CoursesLoading() {
  return (
    <div className="p-6 space-y-6">
      <PageHeaderSkeleton />
      <CourseGridSkeleton />
    </div>
  )
}
