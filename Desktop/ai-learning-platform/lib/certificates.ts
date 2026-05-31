/**
 * SOURCE OF TRUTH — DO NOT DUPLICATE LOGIC
 * Certificate issuance. Eligibility delegates to canCompleteCourse() → isCourseCompleted().
 * UI must not insert into `certificates` or re-check completion rules.
 */

import type { SupabaseClient } from '@supabase/supabase-js'
import { canCompleteCourse } from '@/lib/course-completion'
import { fetchUserProjectSubmission } from '@/lib/final-projects'
import type { Certificate } from '@/lib/types'

const CERTIFICATE_COLUMNS = 'id, user_id, course_id, grade, created_at'

export type GenerateCertificateResult =
  | { ok: true; certificate: Certificate; created: boolean }
  | {
      ok: false
      reason: 'not_eligible' | 'storage_unavailable' | 'failed'
      message?: string
    }

function normalizeCertificate(row: Record<string, unknown>): Certificate {
  return {
    id: String(row.id),
    user_id: String(row.user_id),
    course_id: String(row.course_id),
    grade:
      typeof row.grade === 'number' && Number.isFinite(row.grade)
        ? row.grade
        : null,
    created_at: String(row.created_at ?? new Date().toISOString()),
  }
}

function isMissingTableError(
  error: { code?: string; message?: string } | null
): boolean {
  if (!error) return false
  if (error.code === '42P01' || error.code === 'PGRST205') return true
  const message = error.message?.toLowerCase() ?? ''
  return message.includes('certificates') && message.includes('does not exist')
}

/** Final project grade stored on the certificate (presentation data only). */
export async function resolveCertificateGrade(
  supabase: SupabaseClient,
  userId: string,
  courseId: string
): Promise<number | null> {
  const submission = await fetchUserProjectSubmission(supabase, userId, courseId)
  if (
    submission &&
    typeof submission.grade === 'number' &&
    Number.isFinite(submission.grade)
  ) {
    return submission.grade
  }
  return null
}

export async function getCertificate(
  supabase: SupabaseClient,
  userId: string,
  courseId: string
): Promise<Certificate | null> {
  const { data, error } = await supabase
    .from('certificates')
    .select(CERTIFICATE_COLUMNS)
    .eq('user_id', userId)
    .eq('course_id', courseId)
    .maybeSingle()

  if (error) {
    if (isMissingTableError(error)) {
      console.warn(
        '[certificates] table not found — run lib/supabase/migrations/certificates.sql'
      )
      return null
    }
    console.error('[certificates] getCertificate:', error.message)
    return null
  }

  return data ? normalizeCertificate(data as Record<string, unknown>) : null
}

/**
 * True when the learner has met all course completion requirements
 * (reads existing completion rules via canCompleteCourse — does not change them).
 */
export async function isCertificateAvailable(
  supabase: SupabaseClient,
  userId: string,
  courseId: string
): Promise<boolean> {
  const { allowed } = await canCompleteCourse(supabase, userId, courseId)
  return allowed
}

/**
 * Issues or returns an existing certificate when the course is fully completed.
 * Includes final project grade when a submission exists.
 */
export async function generateCertificate(
  supabase: SupabaseClient,
  userId: string,
  courseId: string
): Promise<GenerateCertificateResult> {
  const { allowed, message } = await canCompleteCourse(supabase, userId, courseId)
  if (!allowed) {
    return {
      ok: false,
      reason: 'not_eligible',
      message: message ?? 'Course completion requirements are not met yet.',
    }
  }

  const existing = await getCertificate(supabase, userId, courseId)
  if (existing) {
    return { ok: true, certificate: existing, created: false }
  }

  const grade = await resolveCertificateGrade(supabase, userId, courseId)

  const { data, error } = await supabase
    .from('certificates')
    .insert({
      user_id: userId,
      course_id: courseId,
      grade,
    })
    .select(CERTIFICATE_COLUMNS)
    .single()

  if (error) {
    if (error.code === '23505') {
      const row = await getCertificate(supabase, userId, courseId)
      if (row) return { ok: true, certificate: row, created: false }
    }
    if (isMissingTableError(error)) {
      return {
        ok: false,
        reason: 'storage_unavailable',
        message:
          'Certificates storage is not configured. Ask your administrator to run the certificates migration.',
      }
    }
    console.error('[certificates] generateCertificate:', error.message)
    return {
      ok: false,
      reason: 'failed',
      message: 'Could not issue your certificate. Please try again later.',
    }
  }

  if (!data) {
    return {
      ok: false,
      reason: 'failed',
      message: 'Could not issue your certificate. Please try again later.',
    }
  }

  return {
    ok: true,
    certificate: normalizeCertificate(data as Record<string, unknown>),
    created: true,
  }
}

/** @deprecated Use generateCertificate */
export async function createCertificateIfEligible(
  supabase: SupabaseClient,
  userId: string,
  courseId: string
): Promise<Certificate | null> {
  const result = await generateCertificate(supabase, userId, courseId)
  return result.ok ? result.certificate : null
}
