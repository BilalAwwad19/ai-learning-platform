import { Skeleton } from '@/components/ui/skeleton'

export default function AdminCoursesLoading() {
  return (
    <div className="p-6 space-y-6">
      <Skeleton className="h-8 w-48" />
      <Skeleton className="h-64 w-full rounded-lg" />
    </div>
  )
}
