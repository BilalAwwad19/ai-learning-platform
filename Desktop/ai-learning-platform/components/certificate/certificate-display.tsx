/** UI LAYER — renders certificate data from server; no issuance logic. */

import { Award } from 'lucide-react'
import { formatIsoDateSafe } from '@/lib/format-safe'
import { CertificateDownloadButton } from '@/components/certificate/certificate-download-button'
import { CertificateIssuedBadge } from '@/components/certificate/certificate-issued-badge'
import { CourseCompletedBadge } from '@/components/course-completed-badge'
import { Card, CardContent } from '@/components/ui/card'
import { CERTIFICATE_PLATFORM_NAME } from '@/lib/certificate-pdf'
import { ds } from '@/lib/design-system'
import { cn } from '@/lib/utils'
import type { Certificate } from '@/lib/types'

export function CertificateDisplay({
  certificate,
  userName,
  courseName,
  newlyIssued,
}: {
  certificate: Certificate
  userName: string
  courseName: string
  newlyIssued?: boolean
}) {
  const completionDateLabel = formatIsoDateSafe(certificate.created_at)
  const certificateId = certificate.id?.trim() || 'Unavailable'

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2">
        <CourseCompletedBadge />
        <CertificateIssuedBadge />
        {newlyIssued ? (
          <span className={cn(ds.typography.caption, 'text-primary')}>
            Issued just now
          </span>
        ) : null}
      </div>

      <Card className={cn(ds.surface.celebration, 'overflow-hidden')}>
        <CardContent className="p-0">
          <div
            className={cn(
              'bg-gradient-to-br from-primary/10 via-background to-accent/10',
              'px-8 py-12 text-center'
            )}
          >
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-primary/15">
              <Award className="h-8 w-8 text-primary" />
            </div>
            <p className={cn(ds.typography.caption, 'font-semibold uppercase tracking-wider text-primary')}>
              {CERTIFICATE_PLATFORM_NAME}
            </p>
            <h2 className={cn(ds.typography.pageTitle, 'mt-2')}>
              Certificate of Completion
            </h2>
            <p className={cn(ds.typography.description, 'mt-6')}>
              Awarded to
            </p>
            <p className="mt-2 text-2xl font-bold tracking-tight">{userName}</p>
            <p className={cn(ds.typography.description, 'mt-6')}>
              for completing
            </p>
            <p className="mt-2 text-xl font-semibold text-primary">{courseName}</p>
          </div>
          <dl className="grid gap-4 border-t bg-muted/20 px-8 py-6 sm:grid-cols-2">
            <div>
              <dt className={ds.typography.caption}>Completion date</dt>
              <dd className="mt-1 font-medium">{completionDateLabel}</dd>
            </div>
            <div>
              <dt className={ds.typography.caption}>Final project grade</dt>
              <dd className="mt-1 font-medium tabular-nums">
                {certificate.grade !== null
                  ? `${certificate.grade}/100`
                  : 'Not recorded'}
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className={ds.typography.caption}>Certificate ID</dt>
              <dd className="mt-1 font-mono text-sm break-all">{certificateId}</dd>
            </div>
          </dl>
        </CardContent>
      </Card>

      {certificate.id?.trim() ? (
        <CertificateDownloadButton
          userName={userName}
          courseName={courseName}
          completionDateIso={certificate.created_at}
          grade={certificate.grade}
          certificateId={certificate.id}
        />
      ) : (
        <p className={ds.typography.description}>
          PDF download is unavailable until the certificate record is fully saved.
        </p>
      )}
    </div>
  )
}
