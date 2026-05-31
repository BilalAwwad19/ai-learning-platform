/**
 * SERVER LAYER — certificate page orchestration only.
 * SOURCE OF TRUTH — DO NOT DUPLICATE LOGIC: lib/certificates.ts + lib/course-completion.ts
 */

import type { SupabaseClient } from '@supabase/supabase-js'
import { canCompleteCourse } from '@/lib/course-completion'
import { fetchCourseWithCurriculum } from '@/lib/courses'
import { generateCertificate, isCertificateAvailable } from '@/lib/certificates'
import type { Certificate } from '@/lib/types'

export type CertificatePageView =
  | {
      kind: 'unavailable'
      courseId: string
      courseTitle: string
      reason: string | null
    }
  | {
      kind: 'error'
      courseId: string
      courseTitle: string
      message: string
    }
  | {
      kind: 'ready'
      courseId: string
      courseTitle: string
      userName: string
      certificate: Certificate
      newlyIssued: boolean
    }

export async function resolveUserDisplayName(
  supabase: SupabaseClient,
  userId: string,
  email: string | undefined
): Promise<string> {
  const { data: profile } = await supabase
    .from('profiles')
    .select('full_name')
    .eq('id', userId)
    .maybeSingle()

  const fromProfile =
    typeof profile?.full_name === 'string' && profile.full_name.trim()
      ? profile.full_name.trim()
      : null

  if (fromProfile) return fromProfile
  if (email) return email.split('@')[0] ?? 'Student'
  return 'Student'
}

export async function loadCertificatePageView(
  supabase: SupabaseClient,
  userId: string,
  courseId: string,
  email: string | undefined
): Promise<CertificatePageView | 'not_found'> {
  const course = await fetchCourseWithCurriculum(supabase, courseId, {
    userId,
  })

  if (!course) return 'not_found'

  const courseTitle = course.title || 'Untitled course'

  const available = await isCertificateAvailable(supabase, userId, courseId)
  if (!available) {
    const { message } = await canCompleteCourse(supabase, userId, courseId)
    return {
      kind: 'unavailable',
      courseId,
      courseTitle,
      reason: message,
    }
  }

  const issued = await generateCertificate(supabase, userId, courseId)

  if (!issued.ok) {
    if (issued.reason === 'not_eligible') {
      return {
        kind: 'unavailable',
        courseId,
        courseTitle,
        reason: issued.message ?? null,
      }
    }
    return {
      kind: 'error',
      courseId,
      courseTitle,
      message:
        issued.message ??
        'We could not load your certificate. Please try again later.',
    }
  }

  const userName = await resolveUserDisplayName(supabase, userId, email)

  return {
    kind: 'ready',
    courseId,
    courseTitle,
    userName,
    certificate: issued.certificate,
    newlyIssued: issued.created,
  }
}
