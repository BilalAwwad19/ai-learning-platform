import type { ProjectSubmission, ProjectSubmissionStatus } from '@/lib/types'

export type AdminSubmissionRow = ProjectSubmission & {
  student_name: string | null
  student_email: string | null
  course_title: string | null
}

export type SubmissionsByCourse = {
  courseId: string
  courseTitle: string
  submissions: AdminSubmissionRow[]
}

export function groupSubmissionsByCourse(
  submissions: AdminSubmissionRow[]
): SubmissionsByCourse[] {
  const map = new Map<string, AdminSubmissionRow[]>()

  for (const row of submissions) {
    const list = map.get(row.course_id) ?? []
    list.push(row)
    map.set(row.course_id, list)
  }

  return [...map.entries()]
    .map(([courseId, rows]) => ({
      courseId,
      courseTitle: rows[0]?.course_title ?? 'Untitled course',
      submissions: [...rows].sort(
        (a, b) =>
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      ),
    }))
    .sort((a, b) => a.courseTitle.localeCompare(b.courseTitle))
}

export function getAdminSubmissionStatusLabel(
  submission: Pick<ProjectSubmission, 'status' | 'grade'>
): 'Pending' | 'Reviewed' | 'Rejected' {
  if (submission.status === 'rejected') return 'Rejected'
  if (
    submission.grade !== null ||
    submission.status === 'reviewed' ||
    submission.status === 'approved'
  ) {
    return 'Reviewed'
  }
  return 'Pending'
}

export function adminStatusBadgeClass(
  label: ReturnType<typeof getAdminSubmissionStatusLabel>
): string {
  if (label === 'Reviewed') {
    return 'bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-300'
  }
  if (label === 'Rejected') {
    return 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300'
  }
  return 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
}

export function isSubmissionPending(status: ProjectSubmissionStatus): boolean {
  return status === 'submitted' || status === 'pending'
}
