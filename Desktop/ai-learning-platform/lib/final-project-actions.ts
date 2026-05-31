'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { isUserEnrolled } from '@/lib/enrollments'
import {
  ALLOWED_SUBMISSION_EXTENSIONS,
  buildSubmissionStoragePath,
  FINAL_PROJECTS_BUCKET,
  isAllowedSubmissionFile,
} from '@/lib/final-projects'
import { NEW_SUBMISSION_DB_STATUS } from '@/lib/final-project-submission'
import { verifyAdminAccess } from '@/lib/rbac'
import type { ProjectSubmissionStatus } from '@/lib/types'

const MAX_FILE_BYTES = 15 * 1024 * 1024

export type ActionResult = { success: boolean; error?: string }

async function requireStudentForCourse(courseId: string) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return { supabase: null, userId: null, error: 'You must be signed in to submit' }
  }

  const isAdmin = await verifyAdminAccess(supabase)
  if (isAdmin) {
    return {
      supabase: null,
      userId: null,
      error: 'Admins cannot submit student projects from this form',
    }
  }

  const enrolled = await isUserEnrolled(supabase, user.id, courseId)
  if (!enrolled) {
    return {
      supabase: null,
      userId: null,
      error: 'Enroll in this course before submitting a final project',
    }
  }

  return { supabase, userId: user.id, error: null }
}

async function insertSubmissionRow(
  supabase: Awaited<ReturnType<typeof createClient>>,
  payload: Record<string, unknown>
) {
  const { data, error } = await supabase
    .from('project_submissions')
    .insert(payload)
    .select('id')
    .single()

  if (!error) return { data, error: null }

  const message = error.message.toLowerCase()

  if (message.includes('lesson_id') && 'lesson_id' in payload) {
    const { lesson_id: _lessonId, ...withoutLesson } = payload
    return supabase
      .from('project_submissions')
      .insert(withoutLesson)
      .select('id')
      .single()
  }

  if (message.includes('pending') && payload.status === 'pending') {
    return supabase
      .from('project_submissions')
      .insert({ ...payload, status: NEW_SUBMISSION_DB_STATUS })
      .select('id')
      .single()
  }

  return { data: null, error }
}

export async function submitFinalProjectAction(
  courseId: string,
  formData: FormData
): Promise<ActionResult> {
  const { supabase, userId, error: authError } = await requireStudentForCourse(
    courseId
  )
  if (!supabase || !userId) {
    return { success: false, error: authError ?? 'Unauthorized' }
  }

  const title = String(formData.get('title') ?? '').trim() || 'Final Project'
  const description = String(formData.get('description') ?? '').trim()
  const lessonId = String(formData.get('lesson_id') ?? '').trim() || null
  const file = formData.get('file')

  const { data: existing } = await supabase
    .from('project_submissions')
    .select('id')
    .eq('user_id', userId)
    .eq('course_id', courseId)
    .maybeSingle()

  if (existing?.id) {
    return {
      success: false,
      error: 'You have already submitted your final project.',
    }
  }

  if (!(file instanceof File) || file.size === 0) {
    return { success: false, error: 'Please attach a project file' }
  }

  if (!isAllowedSubmissionFile(file)) {
    return {
      success: false,
      error: `Allowed file types: ${ALLOWED_SUBMISSION_EXTENSIONS.join(', ')}`,
    }
  }

  if (file.size > MAX_FILE_BYTES) {
    return { success: false, error: 'File must be 15 MB or smaller' }
  }

  const storagePath = buildSubmissionStoragePath(userId, file.name)

  const { error: uploadError } = await supabase.storage
    .from(FINAL_PROJECTS_BUCKET)
    .upload(storagePath, file, {
      cacheControl: '3600',
      upsert: false,
    })

  if (uploadError) {
    console.error('[final-project] upload:', uploadError)
    return {
      success: false,
      error: uploadError.message.includes('Bucket not found')
        ? 'Storage bucket "final-projects" is not configured. Ask an admin to run the final-projects migration.'
        : uploadError.message,
    }
  }

  const insertPayload: Record<string, unknown> = {
    user_id: userId,
    course_id: courseId,
    title,
    description,
    file_url: storagePath,
    status: NEW_SUBMISSION_DB_STATUS,
    feedback: null,
    grade: null,
  }

  if (lessonId) {
    insertPayload.lesson_id = lessonId
  }

  const { data: inserted, error: dbError } = await insertSubmissionRow(
    supabase,
    insertPayload
  )

  if (dbError || !inserted?.id) {
    await supabase.storage.from(FINAL_PROJECTS_BUCKET).remove([storagePath])
    console.error('[final-project] save submission:', dbError?.message)
    return {
      success: false,
      error: dbError?.message ?? 'Could not save submission',
    }
  }

  revalidatePath(`/courses/${courseId}`)
  revalidatePath(`/courses/${courseId}/final-project`)
  if (lessonId) {
    revalidatePath(`/courses/${courseId}/lessons/${lessonId}`)
  }
  revalidatePath('/admin/final-projects')

  return { success: true }
}

export async function reviewProjectSubmissionAction(input: {
  submissionId: string
  courseId: string
  status: ProjectSubmissionStatus
  feedback: string
  grade: number | null
}): Promise<ActionResult> {
  const supabase = await createClient()
  const isAdmin = await verifyAdminAccess(supabase)
  if (!isAdmin) {
    return { success: false, error: 'Admin access required' }
  }

  if (
    input.status !== 'submitted' &&
    input.status !== 'pending' &&
    input.status !== 'reviewed' &&
    input.status !== 'approved' &&
    input.status !== 'rejected'
  ) {
    return { success: false, error: 'Invalid status' }
  }

  if (
    input.grade !== null &&
    (input.grade < 0 || input.grade > 100 || !Number.isFinite(input.grade))
  ) {
    return { success: false, error: 'Grade must be between 0 and 100' }
  }

  const dbStatus =
    input.status === 'pending' ? NEW_SUBMISSION_DB_STATUS : input.status

  const { error } = await supabase
    .from('project_submissions')
    .update({
      status: dbStatus,
      feedback: input.feedback.trim() || null,
      grade: input.grade,
    })
    .eq('id', input.submissionId)
    .eq('course_id', input.courseId)

  if (error) {
    console.error('[final-project] review:', error)
    return { success: false, error: error.message }
  }

  revalidatePath('/admin/final-projects')
  revalidatePath(`/admin/final-projects/${input.courseId}`)
  revalidatePath(`/admin/final-projects/submissions/${input.submissionId}`)
  revalidatePath(`/courses/${input.courseId}/final-project`)
  revalidatePath(`/courses/${input.courseId}`)

  return { success: true }
}

export async function getSubmissionDownloadUrlAction(
  submissionId: string
): Promise<{ url: string | null; error?: string }> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return { url: null, error: 'Not signed in' }
  }

  const { data: row, error } = await supabase
    .from('project_submissions')
    .select('user_id, file_url')
    .eq('id', submissionId)
    .maybeSingle()

  if (error || !row) {
    return { url: null, error: 'Submission not found' }
  }

  const isAdmin = await verifyAdminAccess(supabase)
  if (row.user_id !== user.id && !isAdmin) {
    return { url: null, error: 'Access denied' }
  }

  const { data: signed, error: signError } = await supabase.storage
    .from(FINAL_PROJECTS_BUCKET)
    .createSignedUrl(row.file_url, 3600)

  if (signError) {
    return { url: null, error: signError.message }
  }

  return { url: signed.signedUrl }
}
