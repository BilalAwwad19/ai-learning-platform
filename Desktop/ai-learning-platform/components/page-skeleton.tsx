import { Skeleton } from '@/components/ui/skeleton'
import { ds } from '@/lib/design-system'
import { cn } from '@/lib/utils'

export function PageHeaderSkeleton() {
  return (
    <div className="space-y-2">
      <Skeleton className="h-8 w-56" />
      <Skeleton className="h-4 w-80 max-w-full" />
    </div>
  )
}

export function StatCardsSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className={cn('grid md:grid-cols-3', ds.spacing.grid)}>
      {Array.from({ length: count }).map((_, i) => (
        <Skeleton key={i} className={cn('h-28 w-full', ds.radius.lg)} />
      ))}
    </div>
  )
}

export function CourseGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className={cn('grid md:grid-cols-2 xl:grid-cols-3', ds.spacing.gridCards)}>
      {Array.from({ length: count }).map((_, i) => (
        <Skeleton key={i} className={cn('h-64 w-full', ds.radius.lg)} />
      ))}
    </div>
  )
}

export function TableSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="space-y-3">
      <Skeleton className="h-10 w-full rounded-md" />
      {Array.from({ length: rows }).map((_, i) => (
        <Skeleton key={i} className="h-14 w-full rounded-md" />
      ))}
    </div>
  )
}
