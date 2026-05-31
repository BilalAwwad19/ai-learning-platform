import { Card, CardContent } from '@/components/ui/card'
import { ds } from '@/lib/design-system'
import { cn } from '@/lib/utils'

function Bone({ className }: { className?: string }) {
  return <div className={cn(ds.skeleton, className)} />
}

export function DashboardLoadingSkeleton() {
  return (
    <div className={cn(ds.spacing.page, ds.spacing.pageStack)}>
      <div className="space-y-2">
        <Bone className="h-7 w-56" />
        <Bone className="h-4 w-72 max-w-full" />
      </div>
      <div className={cn('grid md:grid-cols-3', ds.spacing.grid)}>
        {[0, 1, 2].map((item) => (
          <Card key={item} className={ds.surface.cardMuted}>
            <CardContent className={ds.spacing.cardBodyCompact}>
              <Bone className="h-10 w-full" />
            </CardContent>
          </Card>
        ))}
      </div>
      <div className={cn('grid md:grid-cols-2 xl:grid-cols-3', ds.spacing.gridCards)}>
        {[0, 1, 2].map((item) => (
          <Card key={item} className={ds.surface.cardMuted}>
            <CardContent className={cn(ds.spacing.cardBodyCompact, 'space-y-4')}>
              <Bone className="aspect-video w-full" />
              <Bone className="h-5 w-3/4" />
              <Bone className="h-9 w-full" />
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}

export function CourseLoadingSkeleton() {
  return (
    <div
      className={cn(
        ds.spacing.page,
        ds.spacing.pageStack,
        'max-w-5xl mx-auto w-full'
      )}
    >
      <Bone className="h-4 w-24" />
      <div className="grid gap-6 md:grid-cols-[1fr_2fr]">
        <Bone className="aspect-video w-full rounded-xl" />
        <div className="space-y-4">
          <Bone className="h-8 w-2/3" />
          <Bone className="h-4 w-full" />
          <Bone className="h-4 w-1/2" />
          <Bone className="h-9 w-36" />
        </div>
      </div>
      <Card className={ds.surface.cardMuted}>
        <CardContent className={cn(ds.spacing.cardBody, 'space-y-3')}>
          <Bone className="h-6 w-40" />
          {[0, 1, 2].map((item) => (
            <Bone key={item} className="h-14 w-full" />
          ))}
        </CardContent>
      </Card>
    </div>
  )
}

export function LessonLoadingSkeleton() {
  return (
    <div className={cn(ds.learning.stackLoose, 'min-h-0 flex-1 p-4 md:p-6')}>
      <Bone className="h-5 w-48" />
      <Bone className="h-3 w-full max-w-md" />
      <Card className={ds.surface.cardMuted}>
        <CardContent className={cn(ds.spacing.cardBody, 'space-y-4')}>
          <Bone className="h-6 w-2/3" />
          <Bone className="h-4 w-full" />
          <Bone className="h-4 w-5/6" />
          <Bone className="h-4 w-4/5" />
        </CardContent>
      </Card>
      <Bone className="h-12 w-full max-w-xl" />
    </div>
  )
}

export function CertificateLoadingSkeleton() {
  return (
    <div
      className={cn(
        ds.spacing.page,
        ds.spacing.pageStack,
        'max-w-3xl mx-auto w-full'
      )}
    >
      <div className="space-y-2">
        <Bone className="h-7 w-48" />
        <Bone className="h-4 w-56" />
      </div>
      <Card className={ds.surface.cardMuted}>
        <CardContent className="space-y-6 p-8">
          <Bone className="mx-auto h-14 w-14 rounded-full" />
          <Bone className="mx-auto h-6 w-64" />
          <Bone className="mx-auto h-4 w-40" />
          <div className="grid gap-4 sm:grid-cols-2">
            <Bone className="h-12 w-full" />
            <Bone className="h-12 w-full" />
          </div>
          <Bone className="h-10 w-40" />
        </CardContent>
      </Card>
    </div>
  )
}
