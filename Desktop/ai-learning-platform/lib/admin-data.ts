import type { SupabaseClient } from '@supabase/supabase-js'
import { fetchCourseWithCurriculumForAdmin } from '@/lib/courses'
import type { CourseWithModules, UserRole } from '@/lib/types'

export interface AdminCourseRow {
  id: string
  title: string
  description: string
  created_at: string
}

export interface AdminProfileRow {
  id: string
  full_name: string | null
  email: string | null
  role: UserRole
  created_at?: string
}

type AdminUsersViewRow = {
  id: string
  full_name: string | null
  email: string | null
  role: string | null
  created_at: string | null
}

function mapAdminUsersViewRow(row: AdminUsersViewRow): AdminProfileRow {
  return {
    id: row.id,
    full_name: row.full_name,
    email: row.email ?? null,
    role: row.role === 'admin' ? 'admin' : 'student',
    created_at: row.created_at ?? undefined,
  }
}

async function fetchAdminUserLookup(
  supabase: SupabaseClient,
  userIds?: string[]
): Promise<Map<string, { full_name: string | null; email: string | null }>> {
  let query = supabase
    .from('admin_users_view')
    .select('id, full_name, email')

  if (userIds && userIds.length > 0) {
    query = query.in('id', userIds)
  }

  const { data, error } = await query

  if (error) {
    console.error('[admin] admin_users_view lookup error:', error)
    return new Map()
  }

  return new Map(
    (data ?? []).map((row) => [
      row.id,
      { full_name: row.full_name, email: row.email ?? null },
    ])
  )
}

export interface AdminEnrollmentRow {
  user_id: string
  course_id: string
  enrolled_at: string
  user_name: string | null
  user_email: string | null
  course_title: string | null
}

export interface AdminUserProgressRow {
  lesson_id: string
  completed: boolean
  completed_at: string | null
  lesson_title: string | null
}

export async function fetchAdminCourses(
  supabase: SupabaseClient
): Promise<{ data: AdminCourseRow[]; error?: string }> {
  const { data, error } = await supabase
    .from('courses')
    .select('id, title, description, created_at')
    .order('created_at', { ascending: false })

  if (error) {
    console.error('[admin] courses fetch error:', error)
    return { data: [], error: error.message }
  }

  return { data: data ?? [] }
}

export async function fetchAdminCourseTitle(
  supabase: SupabaseClient,
  courseId: string
): Promise<{ data: { id: string; title: string } | null; error?: string }> {
  const { data, error } = await supabase
    .from('courses')
    .select('id, title')
    .eq('id', courseId)
    .maybeSingle()

  if (error) {
    console.error('[admin] course title fetch error:', error)
    return { data: null, error: error.message }
  }

  if (!data) {
    return { data: null }
  }

  return {
    data: {
      id: data.id,
      title: data.title?.trim() || 'Untitled course',
    },
  }
}

export async function fetchAdminCourseDetail(
  supabase: SupabaseClient,
  courseId: string
): Promise<{ data: CourseWithModules | null; error?: string }> {
  const course = await fetchCourseWithCurriculumForAdmin(supabase, courseId)
  if (!course) {
    return { data: null, error: 'Course not found' }
  }
  return { data: course }
}

export async function fetchAdminProfiles(
  supabase: SupabaseClient
): Promise<{ data: AdminProfileRow[]; error?: string }> {
  const { data, error } = await supabase
    .from('admin_users_view')
    .select('id, full_name, email, role, created_at')
    .order('created_at', { ascending: false })

  if (error) {
    console.error('[admin] admin_users_view fetch error:', error)
    return { data: [], error: error.message }
  }

  return {
    data: (data ?? []).map((row) => mapAdminUsersViewRow(row as AdminUsersViewRow)),
  }
}

export async function fetchAdminProfileById(
  supabase: SupabaseClient,
  userId: string
): Promise<{ data: AdminProfileRow | null; error?: string }> {
  const { data, error } = await supabase
    .from('admin_users_view')
    .select('id, full_name, email, role, created_at')
    .eq('id', userId)
    .maybeSingle()

  if (error) {
    return { data: null, error: error.message }
  }

  if (!data) return { data: null, error: 'User not found' }

  return {
    data: mapAdminUsersViewRow(data as AdminUsersViewRow),
  }
}

export async function fetchAdminEnrollments(
  supabase: SupabaseClient
): Promise<{ data: AdminEnrollmentRow[]; error?: string }> {
  const { data, error } = await supabase
    .from('enrollments')
    .select(`
      user_id,
      course_id,
      enrolled_at,
      courses:course_id ( title )
    `)
    .order('enrolled_at', { ascending: false })

  if (error) {
    console.error('[admin] enrollments fetch error:', error)
    return { data: [], error: error.message }
  }

  const rows = data ?? []
  const userIds = [...new Set(rows.map((row) => row.user_id))]
  const userLookup = await fetchAdminUserLookup(supabase, userIds)

  return {
    data: rows.map((row) => {
      const course = Array.isArray(row.courses)
        ? row.courses[0]
        : row.courses
      const user = userLookup.get(row.user_id)

      return {
        user_id: row.user_id,
        course_id: row.course_id,
        enrolled_at: row.enrolled_at,
        user_name: user?.full_name ?? null,
        user_email: user?.email ?? null,
        course_title: course?.title ?? null,
      }
    }),
  }
}

export async function fetchAdminUserEnrollments(
  supabase: SupabaseClient,
  userId: string
): Promise<{ data: AdminEnrollmentRow[]; error?: string }> {
  const [enrollmentsResult, userLookup] = await Promise.all([
    supabase
      .from('enrollments')
      .select(`
        user_id,
        course_id,
        enrolled_at,
        courses:course_id ( title )
      `)
      .eq('user_id', userId)
      .order('enrolled_at', { ascending: false }),
    fetchAdminUserLookup(supabase, [userId]),
  ])

  const { data, error } = enrollmentsResult

  if (error) {
    return { data: [], error: error.message }
  }

  const user = userLookup.get(userId)

  return {
    data: (data ?? []).map((row) => {
      const course = Array.isArray(row.courses)
        ? row.courses[0]
        : row.courses

      return {
        user_id: row.user_id,
        course_id: row.course_id,
        enrolled_at: row.enrolled_at,
        user_name: user?.full_name ?? null,
        user_email: user?.email ?? null,
        course_title: course?.title ?? null,
      }
    }),
  }
}

export async function fetchAdminUserProgress(
  supabase: SupabaseClient,
  userId: string
): Promise<{ data: AdminUserProgressRow[]; error?: string }> {
  const { data, error } = await supabase
    .from('lesson_progress')
    .select('lesson_id, completed, completed_at')
    .eq('user_id', userId)
    .order('completed_at', { ascending: false })

  if (error) {
    return { data: [], error: error.message }
  }

  const rows = data ?? []
  if (rows.length === 0) {
    return { data: [] }
  }

  const lessonIds = rows.map((r) => r.lesson_id)
  const { data: lessons } = await supabase
    .from('lessons')
    .select('id, title')
    .in('id', lessonIds)

  const titleById = new Map(
    (lessons ?? []).map((l) => [l.id, l.title as string])
  )

  return {
    data: rows.map((row) => ({
      lesson_id: row.lesson_id,
      completed: Boolean(row.completed),
      completed_at: row.completed_at,
      lesson_title: titleById.get(row.lesson_id) ?? null,
    })),
  }
}

export interface AdminPlatformStats {
  totalUsers: number
  totalStudents: number
  totalAdmins: number
  totalCourses: number
  totalEnrollments: number
  totalLessons: number
}

export async function fetchAdminPlatformStats(
  supabase: SupabaseClient
): Promise<{ data: AdminPlatformStats; error?: string }> {
  const [totalUsersRes, adminsRes, coursesRes, enrollmentsRes, lessonsRes] =
    await Promise.all([
      supabase.from('profiles').select('*', { count: 'exact', head: true }),
      supabase
        .from('profiles')
        .select('*', { count: 'exact', head: true })
        .eq('role', 'admin'),
      supabase.from('courses').select('id', { count: 'exact', head: true }),
      supabase
        .from('enrollments')
        .select('user_id', { count: 'exact', head: true }),
      supabase.from('lessons').select('id', { count: 'exact', head: true }),
    ])

  if (totalUsersRes.error) {
    return {
      data: {
        totalUsers: 0,
        totalStudents: 0,
        totalAdmins: 0,
        totalCourses: 0,
        totalEnrollments: 0,
        totalLessons: 0,
      },
      error: totalUsersRes.error.message,
    }
  }

  const totalUsers = totalUsersRes.count ?? 0
  const totalAdmins = adminsRes.count ?? 0

  return {
    data: {
      totalUsers,
      totalStudents: Math.max(0, totalUsers - totalAdmins),
      totalAdmins,
      totalCourses: coursesRes.count ?? 0,
      totalEnrollments: enrollmentsRes.count ?? 0,
      totalLessons: lessonsRes.count ?? 0,
    },
  }
}
