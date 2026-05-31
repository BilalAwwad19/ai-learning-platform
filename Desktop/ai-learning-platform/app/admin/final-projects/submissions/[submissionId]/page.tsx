import { notFound } from 'next/navigation'
import { DashboardPageShell } from '@/components/dashboard-page-shell'
import { LazySubmissionReviewPanel } from '@/components/admin/lazy/admin-lazy-chunks'
import { fetchSubmissionByIdAdmin } from '@/lib/final-projects'
import { createClient } from '@/lib/supabase/server'

export default async function AdminSubmissionDetailPage({
  params,
}: {
  params: Promise<{ submissionId: string }>
}) {
  const { submissionId } = await params
  const supabase = await createClient()
  const submission = await fetchSubmissionByIdAdmin(supabase, submissionId)

  if (!submission) {
    notFound()
  }

  return (
    <DashboardPageShell
      title={submission.title || 'Final project submission'}
      description={submission.course_title ?? 'Course submission'}
      backHref="/admin/final-projects"
      backLabel="All submissions"
      breadcrumbs={[
        { label: 'Admin', href: '/admin' },
        { label: 'Final projects', href: '/admin/final-projects' },
        {
          label: submission.course_title ?? 'Course',
          href: `/admin/final-projects/${submission.course_id}`,
        },
        { label: submission.student_name ?? 'Submission' },
      ]}
    >
      <LazySubmissionReviewPanel submission={submission} />
    </DashboardPageShell>
  )
}
