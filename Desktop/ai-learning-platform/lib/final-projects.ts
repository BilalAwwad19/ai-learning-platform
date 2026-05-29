import type { SupabaseClient } from '@supabase/supabase-js'
import type {
  FinalProjectBrief,
  ProjectSubmission,
  ProjectSubmissionStatus,
  ProjectSubmissionWithStudent,
} from '@/lib/types'

export const FINAL_PROJECTS_BUCKET = 'final-projects'

const PROJECT_SUBMISSION_COLUMNS =
  'id, user_id, course_id, title, description, file_url, status, grade, feedback, created_at'

async function fetchStudentProfilesMap(
  supabase: SupabaseClient,
  userIds: string[]
): Promise<Map<string, { name: string | null; email: string | null }>> {
  if (userIds.length === 0) return new Map()

  const { data: viewUsers, error: viewError } = await supabase
    .from('admin_users_view')
    .select('id, full_name, email')
    .in('id', userIds)

  if (!viewError && viewUsers?.length) {
    return new Map(
      viewUsers.map((u) => [
        u.id,
        { name: u.full_name as string | null, email: u.email as string | null },
      ])
    )
  }

  const { data: profiles } = await supabase
    .from('profiles')
    .select('id, full_name')
    .in('id', userIds)

  return new Map(
    (profiles ?? []).map((p) => [
      p.id,
      { name: p.full_name as string | null, email: null },
    ])
  )
}

export function fileNameFromStoragePath(fileUrl: string): string {
  const segment = fileUrl.split('/').pop() ?? fileUrl
  const match = segment.match(/^\d+-(.+)$/)
  return match ? match[1] : segment
}

function normalizeStatus(status: string | null | undefined): ProjectSubmissionStatus {
  if (
    status === 'reviewed' ||
    status === 'approved' ||
    status === 'rejected'
  ) {
    return status
  }
  return 'submitted'
}

export function normalizeProjectSubmission(
  row: Record<string, unknown>
): ProjectSubmission {
  return {
    id: String(row.id),
    user_id: String(row.user_id),
    course_id: String(row.course_id),
    title: String(row.title ?? ''),
    description: String(row.description ?? ''),
    file_url: String(row.file_url ?? ''),
    status: normalizeStatus(row.status as string),
    feedback: (row.feedback as string | null) ?? null,
    grade:
      typeof row.grade === 'number' && Number.isFinite(row.grade)
        ? row.grade
        : null,
    created_at: String(row.created_at ?? new Date().toISOString()),
  }
}

function normalizeFinalProjectBrief(
  row: Record<string, unknown>
): FinalProjectBrief {
  const instructions = String(
    row.instructions ?? row.requirements ?? ''
  ).trim()
  return {
    course_id: String(row.course_id),
    title: String(row.title ?? '').trim(),
    description: String(row.description ?? '').trim(),
    instructions,
    requirements: instructions,
  }
}

/** Load final project brief from Supabase `course_final_projects` only. */
export async function fetchCourseFinalProject(
  supabase: SupabaseClient,
  courseId: string
): Promise<FinalProjectBrief | null> {
  const { data, error } = await supabase
    .from('course_final_projects')
    .select('*')
    .eq('course_id', courseId)
    .maybeSingle()

  if (error) {
    const code = (error as { code?: string }).code
    const message = error.message.toLowerCase()
    const isExpectedMissingSchema =
      code === '42P01' ||
      code === 'PGRST205' ||
      message.includes('does not exist') ||
      message.includes('could not find')

    if (!isExpectedMissingSchema) {
      console.error('[final-projects] fetch brief:', error.message)
    }
    return null
  }

  if (!data) return null

  const brief = normalizeFinalProjectBrief(data as Record<string, unknown>)
  if (!brief.title && !brief.description && !brief.instructions) {
    return null
  }

  return brief
}

export async function fetchUserProjectSubmission(
  supabase: SupabaseClient,
  userId: string,
  courseId: string
): Promise<ProjectSubmission | null> {
  const { data, error } = await supabase
    .from('project_submissions')
    .select(PROJECT_SUBMISSION_COLUMNS)
    .eq('user_id', userId)
    .eq('course_id', courseId)
    .maybeSingle()

  if (error) {
    console.error('[final-projects] fetch submission:', error.message)
    return null
  }

  if (!data) return null

  return normalizeProjectSubmission(data as Record<string, unknown>)
}

export async function fetchCourseSubmissions(
  supabase: SupabaseClient,
  courseId: string
): Promise<ProjectSubmissionWithStudent[]> {
  const { data, error } = await supabase
    .from('project_submissions')
    .select(PROJECT_SUBMISSION_COLUMNS)
    .eq('course_id', courseId)
    .order('created_at', { ascending: false })

  if (error) {
    console.error('[final-projects] fetch course submissions:', error.message)
    return []
  }

  const rows = (data ?? []).map((row) =>
    normalizeProjectSubmission(row as Record<string, unknown>)
  )
  if (rows.length === 0) return []

  const userIds = [...new Set(rows.map((r) => r.user_id))]
  const userMap = await fetchStudentProfilesMap(supabase, userIds)

  return rows.map((row) => {
    const profile = userMap.get(row.user_id)
    return {
      ...row,
      student_name: profile?.name ?? null,
      student_email: profile?.email ?? null,
    }
  })
}

export async function fetchAllSubmissionsAdmin(
  supabase: SupabaseClient
): Promise<
  (ProjectSubmissionWithStudent & { course_title: string | null })[]
> {
  const { data, error } = await supabase
    .from('project_submissions')
    .select(PROJECT_SUBMISSION_COLUMNS)
    .order('created_at', { ascending: false })

  if (error) {
    console.error('[final-projects] fetch all submissions:', error.message)
    return []
  }

  const rows = (data ?? []).map((row) =>
    normalizeProjectSubmission(row as Record<string, unknown>)
  )
  if (rows.length === 0) return []

  const courseIds = [...new Set(rows.map((r) => r.course_id))]
  const userIds = [...new Set(rows.map((r) => r.user_id))]

  const coursesRes = await supabase
    .from('courses')
    .select('id, title')
    .in('id', courseIds)

  const courseMap = new Map(
    (coursesRes.data ?? []).map((c) => [c.id, c.title as string])
  )
  const userMap = await fetchStudentProfilesMap(supabase, userIds)

  return rows.map((row) => {
    const profile = userMap.get(row.user_id)
    return {
      ...row,
      course_title: courseMap.get(row.course_id) ?? null,
      student_name: profile?.name ?? null,
      student_email: profile?.email ?? null,
    }
  })
}

export async function getSubmissionFileSignedUrl(
  supabase: SupabaseClient,
  filePath: string,
  expiresIn = 3600
): Promise<string | null> {
  const { data, error } = await supabase.storage
    .from(FINAL_PROJECTS_BUCKET)
    .createSignedUrl(filePath, expiresIn)

  if (error) {
    console.error('[final-projects] signed url:', error.message)
    return null
  }

  return data.signedUrl
}

export function sanitizeStorageFileName(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120)
}

export function buildSubmissionStoragePath(
  userId: string,
  fileName: string
): string {
  const safe = sanitizeStorageFileName(fileName)
  return `${userId}/${Date.now()}-${safe}`
}

export const ALLOWED_SUBMISSION_EXTENSIONS = [
  '.pdf',
  '.zip',
  '.doc',
  '.docx',
  '.txt',
  '.md',
]

export function isAllowedSubmissionFile(file: File): boolean {
  const lower = file.name.toLowerCase()
  return ALLOWED_SUBMISSION_EXTENSIONS.some((ext) => lower.endsWith(ext))
}
