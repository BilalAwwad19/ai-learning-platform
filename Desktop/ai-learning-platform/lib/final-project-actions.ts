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

  const title = String(formData.get('title') ?? '').trim()
  const description = String(formData.get('description') ?? '').trim()
  const file = formData.get('file')

  if (!title) {
    return { success: false, error: 'Project title is required' }
  }

  const { data: existing } = await supabase
    .from('project_submissions')
    .select('id, file_url, status')
    .eq('user_id', userId)
    .eq('course_id', courseId)
    .maybeSingle()

  const hasNewFile = file instanceof File && file.size > 0

  if (!hasNewFile && !existing) {
    return { success: false, error: 'Please attach a project file' }
  }

  if (hasNewFile && !isAllowedSubmissionFile(file as File)) {
    return {
      success: false,
      error: `Allowed file types: ${ALLOWED_SUBMISSION_EXTENSIONS.join(', ')}`,
    }
  }

  if (existing && existing.status !== 'submitted') {
    return {
      success: false,
      error: 'Your submission has been reviewed and can no longer be changed',
    }
  }

  let storagePath = existing?.file_url ?? ''

  if (hasNewFile) {
    const uploadFile = file as File
    if (uploadFile.size > MAX_FILE_BYTES) {
      return { success: false, error: 'File must be 15 MB or smaller' }
    }

    storagePath = buildSubmissionStoragePath(userId, uploadFile.name)

    const { error: uploadError } = await supabase.storage
      .from(FINAL_PROJECTS_BUCKET)
      .upload(storagePath, uploadFile, {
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

    if (existing?.file_url && existing.file_url !== storagePath) {
      await supabase.storage
        .from(FINAL_PROJECTS_BUCKET)
        .remove([existing.file_url])
        .catch(() => {})
    }

  }

  if (!storagePath) {
    return { success: false, error: 'Please attach a project file' }
  }

  const payload = {
    title,
    description,
    file_url: storagePath,
    status: 'submitted' as const,
    feedback: null,
    grade: null,
  }

  const { error: dbError } = existing
    ? await supabase
        .from('project_submissions')
        .update(payload)
        .eq('id', existing.id)
    : await supabase.from('project_submissions').insert({
        user_id: userId,
        course_id: courseId,
        ...payload,
      })

  if (dbError) {
    await supabase.storage.from(FINAL_PROJECTS_BUCKET).remove([storagePath])
    console.error('[final-project] save submission:', dbError)
    return { success: false, error: dbError.message }
  }

  revalidatePath(`/courses/${courseId}`)
  revalidatePath(`/courses/${courseId}/final-project`)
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

  const { error } = await supabase
    .from('project_submissions')
    .update({
      status: input.status,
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
  revalidatePath(`/courses/${input.courseId}/final-project`)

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
