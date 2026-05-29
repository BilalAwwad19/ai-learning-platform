'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { Award, Download, Loader2 } from 'lucide-react'
import { AdminTableToolbar } from '@/components/admin-table-toolbar'
import { SubmissionStatusBadge } from '@/components/final-project/submission-status-badge'
import { SubmissionReviewDialog } from '@/components/admin/submission-review-dialog'
import { EmptyStateCard } from '@/components/empty-state-card'
import { useClientTable } from '@/hooks/use-client-table'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { getSubmissionDownloadUrlAction } from '@/lib/final-project-actions'
import { notify } from '@/lib/notify'
import type { ProjectSubmissionWithStudent } from '@/lib/types'

export type AdminSubmissionRow = ProjectSubmissionWithStudent & {
  course_title: string | null
}

function formatDate(value: string) {
  try {
    return new Date(value).toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    })
  } catch {
    return value
  }
}

export function FinalProjectsManager({
  submissions,
  courseFilter,
}: {
  submissions: AdminSubmissionRow[]
  courseFilter?: string
}) {
  const [reviewing, setReviewing] = useState<AdminSubmissionRow | null>(null)
  const [downloadingId, setDownloadingId] = useState<string | null>(null)

  const filtered = useMemo(() => {
    if (!courseFilter) return submissions
    return submissions.filter((s) => s.course_id === courseFilter)
  }, [submissions, courseFilter])

  const table = useClientTable(filtered, {
    pageSize: 10,
    searchFn: (row, q) =>
      (row.title ?? '').toLowerCase().includes(q) ||
      (row.student_name ?? '').toLowerCase().includes(q) ||
      (row.student_email ?? '').toLowerCase().includes(q) ||
      (row.course_title ?? '').toLowerCase().includes(q) ||
      row.status.toLowerCase().includes(q),
  })

  const handleDownload = async (id: string) => {
    setDownloadingId(id)
    const { url, error } = await getSubmissionDownloadUrlAction(id)
    setDownloadingId(null)
    if (error || !url) {
      notify.error('Download failed', error)
      return
    }
    window.open(url, '_blank', 'noopener,noreferrer')
  }

  if (submissions.length === 0) {
    return (
      <EmptyStateCard
        icon={Award}
        title="No submissions yet"
        description="Student final project submissions will appear here."
      />
    )
  }

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>
            Submissions
            {courseFilter ? '' : ` (${submissions.length})`}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <AdminTableToolbar
            query={table.query}
            onSearchChange={table.setSearch}
            page={table.page}
            totalPages={table.totalPages}
            filteredCount={table.filteredCount}
            totalCount={filtered.length}
            onPageChange={table.setPage}
            searchPlaceholder="Search submissions…"
          />

          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 text-left">
                <tr>
                  {!courseFilter && <th className="p-3 font-medium">Course</th>}
                  <th className="p-3 font-medium">Student</th>
                  <th className="p-3 font-medium">Project</th>
                  <th className="p-3 font-medium">Status</th>
                  <th className="p-3 font-medium">Grade</th>
                  <th className="p-3 font-medium">Submitted</th>
                  <th className="p-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {table.paginated.map((row) => (
                  <tr key={row.id} className="border-t">
                    {!courseFilter && (
                      <td className="p-3">
                        <Link
                          href={`/admin/final-projects/${row.course_id}`}
                          className="text-primary hover:underline"
                        >
                          {row.course_title ?? 'Course'}
                        </Link>
                      </td>
                    )}
                    <td className="p-3">
                      <p className="font-medium">
                        {row.student_name ?? 'Unknown'}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {row.student_email ?? '—'}
                      </p>
                    </td>
                    <td className="p-3 max-w-[180px] truncate">{row.title}</td>
                    <td className="p-3">
                      <SubmissionStatusBadge status={row.status} />
                    </td>
                    <td className="p-3">
                      {row.grade !== null ? `${row.grade}/100` : '—'}
                    </td>
                    <td className="p-3 text-muted-foreground">
                      {formatDate(row.created_at)}
                    </td>
                    <td className="p-3 text-right space-x-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDownload(row.id)}
                        disabled={downloadingId === row.id}
                      >
                        {downloadingId === row.id ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Download className="h-4 w-4" />
                        )}
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setReviewing(row)}
                      >
                        Review
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {reviewing && (
        <SubmissionReviewDialog
          submission={reviewing}
          open={!!reviewing}
          onOpenChange={(open) => !open && setReviewing(null)}
        />
      )}
    </>
  )
}
