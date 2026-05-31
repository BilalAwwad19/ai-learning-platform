import type { ProjectSubmission, ProjectSubmissionStatus } from '@/lib/types'

/** DB stores `submitted`; UI labels that as pending review. */
export type ProjectSubmissionDisplayState = 'pending_review' | 'reviewed'

export function isSubmissionReviewed(submission: ProjectSubmission): boolean {
  if (submission.grade !== null) return true
  return (
    submission.status === 'reviewed' ||
    submission.status === 'approved' ||
    submission.status === 'rejected'
  )
}

export function getSubmissionDisplayState(
  submission: ProjectSubmission
): ProjectSubmissionDisplayState {
  return isSubmissionReviewed(submission) ? 'reviewed' : 'pending_review'
}

export function getSubmissionDisplayLabel(
  submission: ProjectSubmission
): string {
  return getSubmissionDisplayState(submission) === 'reviewed'
    ? 'Reviewed'
    : 'Pending Review'
}

/** Students may upload only before their first submission is saved. */
export function canStudentUploadSubmission(
  submission: ProjectSubmission | null
): boolean {
  return !submission
}

export function isDbMissingRelationError(error: {
  code?: string
  message?: string
}): boolean {
  const code = error.code ?? ''
  const message = (error.message ?? '').toLowerCase()
  return (
    code === '42P01' ||
    code === 'PGRST205' ||
    message.includes('does not exist') ||
    message.includes('could not find')
  )
}

/** Status written on new rows (schema allows submitted, not pending). */
export const NEW_SUBMISSION_DB_STATUS: ProjectSubmissionStatus = 'submitted'
