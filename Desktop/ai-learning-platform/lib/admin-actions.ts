'use server'

import { revalidatePath } from 'next/cache'
import type { SupabaseClient } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/server'
import { verifyAdminAccess } from '@/lib/rbac'
import type { UserRole } from '@/lib/types'

export type AdminActionResult = {
  success: boolean
  error?: string
}

async function getAdminSupabase() {
  const supabase = await createClient()
  const isAdmin = await verifyAdminAccess(supabase)
  if (!isAdmin) {
    return { supabase: null, error: 'Admin access required' }
  }
  return { supabase, error: null }
}

function revalidateAdmin() {
  revalidatePath('/admin')
  revalidatePath('/admin/courses')
  revalidatePath('/admin/users')
}

function revalidateCourse(courseId: string) {
  revalidatePath(`/admin/courses/${courseId}`)
  revalidateAdmin()
}

function defaultFinalProjectTitle(courseTitle: string): string {
  return `${courseTitle} Final Project`
}

function defaultFinalProjectDescription(courseTitle: string): string {
  return `Apply what you learned in ${courseTitle} by completing a practical final project.`
}

const DEFAULT_FINAL_PROJECT_INSTRUCTIONS = [
  'Build a small project that demonstrates the main concepts from this course.',
  'Include clear problem statement, implementation steps, and final output.',
  'Submit your project files and a short explanation of your decisions.',
].join('\n')

async function nextOrderIndex(
  supabase: SupabaseClient,
  table: 'modules' | 'lessons',
  filter: { column: string; value: string }
): Promise<number> {
  const { data } = await supabase
    .from(table)
    .select('order_index')
    .eq(filter.column, filter.value)
    .order('order_index', { ascending: false })
    .limit(1)

  const max = data?.[0]?.order_index
  return typeof max === 'number' && Number.isFinite(max) ? max + 1 : 0
}

export async function createCourseAction(input: {
  title: string
  description: string
}): Promise<AdminActionResult & { courseId?: string }> {
  const { supabase, error: authError } = await getAdminSupabase()
  if (!supabase) return { success: false, error: authError! }

  const title = input.title.trim()
  const description = input.description.trim()

  if (!title) {
    return { success: false, error: 'Title is required' }
  }

  const { data, error } = await supabase
    .from('courses')
    .insert({
      title,
      description: description || '',
      instructor: 'PyLearn',
      duration: 'Self-paced',
      level: 'Beginner',
    })
    .select('id')
    .single()

  if (error) {
    console.error('[admin] createCourse:', error)
    return { success: false, error: error.message }
  }

  const finalProjectPayload = {
    course_id: data.id,
    title: defaultFinalProjectTitle(title),
    description: defaultFinalProjectDescription(title),
    instructions: DEFAULT_FINAL_PROJECT_INSTRUCTIONS,
  }

  const { error: finalProjectError } = await supabase
    .from('course_final_projects')
    .upsert(finalProjectPayload, { onConflict: 'course_id' })

  if (finalProjectError) {
    const fallbackPayload = {
      course_id: data.id,
      title: defaultFinalProjectTitle(title),
      description: defaultFinalProjectDescription(title),
      requirements: DEFAULT_FINAL_PROJECT_INSTRUCTIONS,
    }

    const { error: legacyInsertError } = await supabase
      .from('course_final_projects')
      .upsert(fallbackPayload, { onConflict: 'course_id' })

    if (legacyInsertError) {
      const code = (legacyInsertError as { code?: string }).code
      const message = legacyInsertError.message.toLowerCase()
      const isExpectedMissingSchema =
        code === '42P01' ||
        code === 'PGRST205' ||
        message.includes('does not exist') ||
        message.includes('could not find')

      if (!isExpectedMissingSchema) {
        console.error('[admin] createCourse final project:', legacyInsertError)
      }
    }
  }

  revalidateCourse(data.id)
  return { success: true, courseId: data.id }
}

export async function updateCourseAction(input: {
  courseId: string
  title: string
  description: string
}): Promise<AdminActionResult> {
  const { supabase, error: authError } = await getAdminSupabase()
  if (!supabase) return { success: false, error: authError! }

  const title = input.title.trim()
  if (!title) {
    return { success: false, error: 'Title is required' }
  }

  const { error } = await supabase
    .from('courses')
    .update({
      title,
      description: input.description.trim(),
    })
    .eq('id', input.courseId)

  if (error) {
    console.error('[admin] updateCourse:', error)
    return { success: false, error: error.message }
  }

  revalidateCourse(input.courseId)
  return { success: true }
}

export async function deleteCourseAction(
  courseId: string
): Promise<AdminActionResult> {
  const { supabase, error: authError } = await getAdminSupabase()
  if (!supabase) return { success: false, error: authError! }

  const { error } = await supabase.from('courses').delete().eq('id', courseId)

  if (error) {
    console.error('[admin] deleteCourse:', error)
    return { success: false, error: error.message }
  }

  revalidateAdmin()
  return { success: true }
}

export async function createModuleAction(input: {
  courseId: string
  title: string
  order_index?: number
}): Promise<AdminActionResult & { moduleId?: string }> {
  const { supabase, error: authError } = await getAdminSupabase()
  if (!supabase) return { success: false, error: authError! }

  const title = input.title.trim()
  if (!title) return { success: false, error: 'Module title is required' }

  const order_index =
    input.order_index ??
    (await nextOrderIndex(supabase, 'modules', {
      column: 'course_id',
      value: input.courseId,
    }))

  const { data, error } = await supabase
    .from('modules')
    .insert({
      course_id: input.courseId,
      title,
      order_index,
    })
    .select('id')
    .single()

  if (error) {
    console.error('[admin] createModule:', error)
    return { success: false, error: error.message }
  }

  revalidateCourse(input.courseId)
  return { success: true, moduleId: data.id }
}

export async function updateModuleAction(input: {
  courseId: string
  moduleId: string
  title: string
  order_index: number
}): Promise<AdminActionResult> {
  const { supabase, error: authError } = await getAdminSupabase()
  if (!supabase) return { success: false, error: authError! }

  const title = input.title.trim()
  if (!title) return { success: false, error: 'Module title is required' }

  const { error } = await supabase
    .from('modules')
    .update({
      title,
      order_index: input.order_index,
    })
    .eq('id', input.moduleId)
    .eq('course_id', input.courseId)

  if (error) {
    console.error('[admin] updateModule:', error)
    return { success: false, error: error.message }
  }

  revalidateCourse(input.courseId)
  return { success: true }
}

export async function deleteModuleAction(
  courseId: string,
  moduleId: string
): Promise<AdminActionResult> {
  const { supabase, error: authError } = await getAdminSupabase()
  if (!supabase) return { success: false, error: authError! }

  const { error } = await supabase
    .from('modules')
    .delete()
    .eq('id', moduleId)
    .eq('course_id', courseId)

  if (error) {
    console.error('[admin] deleteModule:', error)
    return { success: false, error: error.message }
  }

  revalidateCourse(courseId)
  return { success: true }
}

export async function reorderModulesAction(
  courseId: string,
  moduleIdsInOrder: string[]
): Promise<AdminActionResult> {
  const { supabase, error: authError } = await getAdminSupabase()
  if (!supabase) return { success: false, error: authError! }

  for (let index = 0; index < moduleIdsInOrder.length; index++) {
    const { error } = await supabase
      .from('modules')
      .update({ order_index: index })
      .eq('id', moduleIdsInOrder[index])
      .eq('course_id', courseId)

    if (error) {
      console.error('[admin] reorderModules:', error)
      return { success: false, error: error.message }
    }
  }

  revalidateCourse(courseId)
  return { success: true }
}

export async function createLessonAction(input: {
  courseId: string
  moduleId: string
  title: string
  content?: string
  order_index?: number
}): Promise<AdminActionResult & { lessonId?: string }> {
  const { supabase, error: authError } = await getAdminSupabase()
  if (!supabase) return { success: false, error: authError! }

  const title = input.title.trim()
  if (!title) return { success: false, error: 'Lesson title is required' }

  const order_index =
    input.order_index ??
    (await nextOrderIndex(supabase, 'lessons', {
      column: 'module_id',
      value: input.moduleId,
    }))

  const { data, error } = await supabase
    .from('lessons')
    .insert({
      module_id: input.moduleId,
      title,
      content: input.content?.trim() ?? '',
      order_index,
      type: 'reading',
      duration: '5 min',
    })
    .select('id')
    .single()

  if (error) {
    console.error('[admin] createLesson:', error)
    return { success: false, error: error.message }
  }

  revalidateCourse(input.courseId)
  return { success: true, lessonId: data.id }
}

export async function updateLessonAction(input: {
  courseId: string
  moduleId: string
  lessonId: string
  title: string
  content?: string
  order_index: number
}): Promise<AdminActionResult> {
  const { supabase, error: authError } = await getAdminSupabase()
  if (!supabase) return { success: false, error: authError! }

  const title = input.title.trim()
  if (!title) return { success: false, error: 'Lesson title is required' }

  const { error } = await supabase
    .from('lessons')
    .update({
      title,
      content: input.content?.trim() ?? '',
      order_index: input.order_index,
    })
    .eq('id', input.lessonId)
    .eq('module_id', input.moduleId)

  if (error) {
    console.error('[admin] updateLesson:', error)
    return { success: false, error: error.message }
  }

  revalidateCourse(input.courseId)
  return { success: true }
}

export async function deleteLessonAction(
  courseId: string,
  moduleId: string,
  lessonId: string
): Promise<AdminActionResult> {
  const { supabase, error: authError } = await getAdminSupabase()
  if (!supabase) return { success: false, error: authError! }

  const { error } = await supabase
    .from('lessons')
    .delete()
    .eq('id', lessonId)
    .eq('module_id', moduleId)

  if (error) {
    console.error('[admin] deleteLesson:', error)
    return { success: false, error: error.message }
  }

  revalidateCourse(courseId)
  return { success: true }
}

export async function reorderLessonsAction(
  courseId: string,
  moduleId: string,
  lessonIdsInOrder: string[]
): Promise<AdminActionResult> {
  const { supabase, error: authError } = await getAdminSupabase()
  if (!supabase) return { success: false, error: authError! }

  for (let index = 0; index < lessonIdsInOrder.length; index++) {
    const { error } = await supabase
      .from('lessons')
      .update({ order_index: index })
      .eq('id', lessonIdsInOrder[index])
      .eq('module_id', moduleId)

    if (error) {
      console.error('[admin] reorderLessons:', error)
      return { success: false, error: error.message }
    }
  }

  revalidateCourse(courseId)
  return { success: true }
}

export async function updateUserRoleAction(
  userId: string,
  role: UserRole
): Promise<AdminActionResult> {
  const { supabase, error: authError } = await getAdminSupabase()
  if (!supabase) return { success: false, error: authError! }

  if (role !== 'admin' && role !== 'student') {
    return { success: false, error: 'Invalid role' }
  }

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (user?.id === userId && role !== 'admin') {
    return { success: false, error: 'You cannot remove your own admin role' }
  }

  const { error } = await supabase
    .from('profiles')
    .update({ role })
    .eq('id', userId)

  if (error) {
    console.error('[admin] updateUserRole:', error)
    return { success: false, error: error.message }
  }

  revalidatePath('/admin/users')
  revalidatePath(`/admin/users/${userId}`)
  return { success: true }
}

export async function deleteEnrollmentAction(
  userId: string,
  courseId: string
): Promise<AdminActionResult> {
  const { supabase, error: authError } = await getAdminSupabase()
  if (!supabase) return { success: false, error: authError! }

  const { error } = await supabase
    .from('enrollments')
    .delete()
    .eq('user_id', userId)
    .eq('course_id', courseId)

  if (error) {
    console.error('[admin] deleteEnrollment:', error)
    return { success: false, error: error.message }
  }

  revalidatePath('/admin/users')
  revalidatePath(`/admin/users/${userId}`)
  return { success: true }
}
