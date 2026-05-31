'use client'

import dynamic from 'next/dynamic'
import { useMemo, useState } from 'react'
import Link from 'next/link'
import { Award, Search } from 'lucide-react'
import { AdminSectionSkeleton } from '@/components/admin/lazy/admin-section-skeleton'

const SubmissionReviewDialog = dynamic(
  () =>
    import('@/components/admin/submission-review-dialog').then((m) => ({
      default: m.SubmissionReviewDialog,
    })),
  { loading: () => <AdminSectionSkeleton rows={3} /> }
)
import { EmptyStateCard } from '@/components/empty-state-card'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  adminStatusBadgeClass,
  getAdminSubmissionStatusLabel,
  groupSubmissionsByCourse,
  type AdminSubmissionRow,
} from '@/lib/final-projects-admin'
import { cn } from '@/lib/utils'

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

export function FinalProjectsAdminView({
  submissions,
  courseFilter,
}: {
  submissions: AdminSubmissionRow[]
  courseFilter?: string
}) {
  const [selected, setSelected] = useState<AdminSubmissionRow | null>(null)
  const [query, setQuery] = useState('')

  const filtered = useMemo(() => {
    let rows = courseFilter
      ? submissions.filter((s) => s.course_id === courseFilter)
      : submissions

    const q = query.trim().toLowerCase()
    if (!q) return rows

    return rows.filter(
      (row) =>
        (row.title ?? '').toLowerCase().includes(q) ||
        (row.student_name ?? '').toLowerCase().includes(q) ||
        (row.student_email ?? '').toLowerCase().includes(q) ||
        (row.course_title ?? '').toLowerCase().includes(q)
    )
  }, [submissions, courseFilter, query])

  const grouped = useMemo(
    () => groupSubmissionsByCourse(filtered),
    [filtered]
  )

  const pendingCount = filtered.filter(
    (s) => getAdminSubmissionStatusLabel(s) === 'Pending'
  ).length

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
      <div className="grid gap-4 sm:grid-cols-3 mb-6">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total submissions
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold">{filtered.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Pending review
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold text-amber-600 dark:text-amber-400">
              {pendingCount}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Courses
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold">{grouped.length}</p>
          </CardContent>
        </Card>
      </div>

      <div className="relative mb-6 max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search student, project, or course…"
          className="pl-9"
        />
      </div>

      <div className="space-y-8">
        {grouped.map((group) => (
          <Card key={group.courseId}>
            <CardHeader className="flex flex-row items-center justify-between gap-4 space-y-0">
              <div>
                <CardTitle className="text-lg">{group.courseTitle}</CardTitle>
                <p className="text-sm text-muted-foreground mt-1">
                  {group.submissions.length} submission
                  {group.submissions.length === 1 ? '' : 's'}
                </p>
              </div>
              {!courseFilter ? (
                <Button variant="outline" size="sm" asChild>
                  <Link href={`/admin/final-projects/${group.courseId}`}>
                    Course view
                  </Link>
                </Button>
              ) : null}
            </CardHeader>
            <CardContent className="p-0 sm:p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-muted/50 text-left border-t">
                    <tr>
                      <th className="p-3 font-medium">Student</th>
                      <th className="p-3 font-medium">Project</th>
                      <th className="p-3 font-medium">Status</th>
                      <th className="p-3 font-medium">Grade</th>
                      <th className="p-3 font-medium">Submitted</th>
                    </tr>
                  </thead>
                  <tbody>
                    {group.submissions.map((row) => {
                      const statusLabel = getAdminSubmissionStatusLabel(row)
                      return (
                        <tr
                          key={row.id}
                          className="border-t cursor-pointer transition-colors hover:bg-muted/40"
                          onClick={() => setSelected(row)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault()
                              setSelected(row)
                            }
                          }}
                          tabIndex={0}
                          role="button"
                          aria-label={`Review submission from ${row.student_name ?? 'student'}`}
                        >
                          <td className="p-3">
                            <p className="font-medium">
                              {row.student_name ?? 'Unknown'}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {row.student_email ?? '—'}
                            </p>
                          </td>
                          <td className="p-3 max-w-[200px] truncate">
                            {row.title || 'Final project'}
                          </td>
                          <td className="p-3">
                            <Badge
                              variant="secondary"
                              className={cn(adminStatusBadgeClass(statusLabel))}
                            >
                              {statusLabel}
                            </Badge>
                          </td>
                          <td className="p-3">
                            {row.grade !== null ? `${row.grade}/100` : '—'}
                          </td>
                          <td className="p-3 text-muted-foreground whitespace-nowrap">
                            {formatDate(row.created_at)}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {selected ? (
        <SubmissionReviewDialog
          submission={selected}
          open={!!selected}
          onOpenChange={(open) => !open && setSelected(null)}
        />
      ) : null}
    </>
  )
}
