import { redirect, notFound } from 'next/navigation'
import { formatIsoDateSafe } from '@/lib/format-safe'
import { createClient } from '@/lib/supabase/server'
import { CertificateDisplay } from '@/components/certificate/certificate-display'
import { CertificateUnavailable } from '@/components/certificate/certificate-unavailable'
import { DashboardPageShell } from '@/components/dashboard-page-shell'
import { loadCertificatePageView } from '@/lib/server/certificate-page-data'
import { hasValidId } from '@/lib/routes'

interface CertificatePageProps {
  params: Promise<{ courseId: string }>
}

/** UI LAYER — renders server-prepared certificate view only. */
export default async function CertificatePage({ params }: CertificatePageProps) {
  const { courseId: rawCourseId } = await params
  const courseId = decodeURIComponent(rawCourseId).trim()

  if (!hasValidId(courseId)) {
    notFound()
  }

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect(`/login?redirect=/certificates/${encodeURIComponent(courseId)}`)
  }

  const view = await loadCertificatePageView(
    supabase,
    user.id,
    courseId,
    user.email
  )

  if (view === 'not_found') {
    notFound()
  }

  if (view.kind === 'unavailable') {
    return (
      <DashboardPageShell
        title="Course certificate"
        description={view.courseTitle}
        backHref={`/courses/${courseId}`}
        backLabel="Back to course"
        maxWidth="3xl"
      >
        <CertificateUnavailable
          courseId={view.courseId}
          courseTitle={view.courseTitle}
          reason={view.reason}
        />
      </DashboardPageShell>
    )
  }

  if (view.kind === 'error') {
    return (
      <DashboardPageShell
        title="Course certificate"
        description={view.courseTitle}
        backHref={`/courses/${view.courseId}`}
        backLabel="Back to course"
        maxWidth="3xl"
      >
        <CertificateUnavailable
          courseId={view.courseId}
          courseTitle={view.courseTitle}
          reason={view.message}
        />
      </DashboardPageShell>
    )
  }

  if (!view.certificate) {
    return (
      <DashboardPageShell
        title="Course certificate"
        description={view.courseTitle}
        backHref={`/courses/${view.courseId}`}
        backLabel="Back to course"
        maxWidth="3xl"
      >
        <CertificateUnavailable
          courseId={view.courseId}
          courseTitle={view.courseTitle}
          reason="Your certificate could not be loaded. Return to the course and try again after completing all requirements."
        />
      </DashboardPageShell>
    )
  }

  return (
    <DashboardPageShell
      title="Your certificate"
      description={`Issued ${formatIsoDateSafe(view.certificate.created_at)}`}
      backHref={`/courses/${view.courseId}`}
      backLabel="Back to course"
      maxWidth="3xl"
    >
      <CertificateDisplay
        certificate={view.certificate}
        userName={view.userName?.trim() || 'Student'}
        courseName={view.courseTitle}
        newlyIssued={view.newlyIssued}
      />
    </DashboardPageShell>
  )
}
