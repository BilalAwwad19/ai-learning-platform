'use server'

/**
 * SERVER LAYER — course completion + certificate issuance actions.
 * SOURCE OF TRUTH — DO NOT DUPLICATE LOGIC: lib/course-completion.ts, lib/certificates.ts
 */

import { revalidatePath } from 'next/cache'
import { generateCertificate } from '@/lib/certificates'
import { canCompleteCourse } from '@/lib/course-completion'
import { isUserEnrolled } from '@/lib/enrollments'
import { createClient } from '@/lib/supabase/server'

export type CompleteCourseResult = {
  success: boolean
  error?: string
}

export async function completeCourseAction(
  courseId: string
): Promise<CompleteCourseResult> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return { success: false, error: 'You must be signed in' }
  }

  const enrolled = await isUserEnrolled(supabase, user.id, courseId)
  if (!enrolled) {
    return { success: false, error: 'Enroll in this course first' }
  }

  const { allowed, message } = await canCompleteCourse(
    supabase,
    user.id,
    courseId
  )

  if (!allowed) {
    return {
      success: false,
      error: message ?? 'Course completion requirements are not met',
    }
  }

  await generateCertificate(supabase, user.id, courseId)

  revalidatePath(`/courses/${courseId}`)
  revalidatePath(`/certificates/${courseId}`)
  revalidatePath(`/courses/${courseId}/lessons`)
  revalidatePath('/dashboard')
  revalidatePath('/progress')
  revalidatePath('/my-courses')

  return { success: true }
}
