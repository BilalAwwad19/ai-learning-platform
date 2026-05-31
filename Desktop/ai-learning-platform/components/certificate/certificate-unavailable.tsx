import Link from 'next/link'
import { Award, ArrowLeft, BookOpen } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { ds } from '@/lib/design-system'
import { courseHref } from '@/lib/routes'
import { cn } from '@/lib/utils'

export function CertificateUnavailable({
  courseId,
  courseTitle,
  reason,
}: {
  courseId: string
  courseTitle: string
  reason?: string | null
}) {
  const courseUrl = courseHref(courseId) ?? `/courses/${courseId}`

  return (
    <Card className="border-dashed">
      <CardContent className={cn('py-10 text-center', ds.learning.stack)}>
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-muted">
          <Award className="h-7 w-7 text-muted-foreground" />
        </div>
        <div className="space-y-2">
          <h2 className={ds.typography.subsectionTitle}>
            Certificate not available yet
          </h2>
          <p className={cn(ds.typography.description, 'mx-auto max-w-md')}>
            Complete all lessons and pass the final project review for{' '}
            <span className="font-medium text-foreground">{courseTitle}</span>{' '}
            to unlock your certificate.
          </p>
          {reason ? (
            <p
              className={cn(
                ds.typography.caption,
                'mx-auto max-w-md rounded-md bg-amber-50 px-3 py-2 text-amber-900 dark:bg-amber-950/40 dark:text-amber-200'
              )}
            >
              {reason}
            </p>
          ) : null}
        </div>
        <div className="flex flex-col items-center justify-center gap-2 sm:flex-row">
          <Button asChild>
            <Link href={courseUrl}>
              <BookOpen className="mr-2 h-4 w-4" />
              Continue course
            </Link>
          </Button>
          <Button variant="outline" asChild>
            <Link href="/dashboard">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Dashboard
            </Link>
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
