import { createClient, type SupabaseClient } from '@supabase/supabase-js'

import { detectMissingStandardSections } from '@/lib/lesson-structure'
import type { LessonSection, LessonSectionType } from '@/lib/types'

export type LessonAuditResult = {
  lessonId: string
  missingSections: string[]
}

export type LessonAuditContext = {
  lessonId: string
  lessonTitle: string
  moduleTitle: string
  sections: Array<{ type: LessonSectionType; order: number }>
}

type LessonRow = {
  id: string
  title: string | null
  module_id: string
}

type ModuleRow = {
  id: string
  title: string | null
}

type LessonSectionRow = {
  lesson_id: string
  type: LessonSectionType
  order: number | null
}

function createCurriculumSupabaseClient(): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

  if (!url || !key) {
    throw new Error(
      'Missing Supabase env vars. Required: NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (or NEXT_PUBLIC_SUPABASE_ANON_KEY).'
    )
  }

  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}

function normalizeTitle(value: string | null | undefined, fallback: string): string {
  const v = String(value ?? '').trim()
  return v || fallback
}

export function detectMissingSections(
  sections: Array<{ type: LessonSectionType; title?: string; content?: string }>
): string[] {
  const asLessonSections = sections.map((s, index) => ({
    id: `audit-${index}`,
    lesson_id: 'audit',
    type: s.type,
    title: String(s.title ?? ''),
    content: String(s.content ?? ''),
    order: index,
  })) as LessonSection[]
  return detectMissingStandardSections(asLessonSections)
}

export async function fetchLessonAuditContext(
  supabase: SupabaseClient = createCurriculumSupabaseClient()
): Promise<LessonAuditContext[]> {
  const { data: lessons, error: lessonsError } = await supabase
    .from('lessons')
    .select('id, title, module_id')

  if (lessonsError) {
    throw new Error(`[audit-lessons] failed to fetch lessons: ${lessonsError.message}`)
  }

  const moduleIds = [...new Set((lessons ?? []).map((lesson) => lesson.module_id))]
  const { data: modules, error: modulesError } = await supabase
    .from('modules')
    .select('id, title')
    .in('id', moduleIds.length > 0 ? moduleIds : ['00000000-0000-0000-0000-000000000000'])

  if (modulesError) {
    throw new Error(`[audit-lessons] failed to fetch modules: ${modulesError.message}`)
  }

  const lessonIds = (lessons ?? []).map((lesson) => lesson.id)
  const { data: sectionRows, error: sectionsError } = await supabase
    .from('lesson_sections')
    .select('lesson_id, type, order')
    .in('lesson_id', lessonIds.length > 0 ? lessonIds : ['00000000-0000-0000-0000-000000000000'])

  if (sectionsError) {
    throw new Error(`[audit-lessons] failed to fetch lesson_sections: ${sectionsError.message}`)
  }

  const moduleMap = new Map(
    (modules as ModuleRow[] | null | undefined)?.map((m) => [
      m.id,
      normalizeTitle(m.title, 'Untitled module'),
    ]) ?? []
  )

  const sectionsByLesson = new Map<string, Array<{ type: LessonSectionType; order: number }>>()
  for (const row of (sectionRows as LessonSectionRow[] | null | undefined) ?? []) {
    const bucket = sectionsByLesson.get(row.lesson_id) ?? []
    bucket.push({
      type: row.type,
      order: typeof row.order === 'number' && Number.isFinite(row.order) ? row.order : 0,
    })
    sectionsByLesson.set(row.lesson_id, bucket)
  }

  return ((lessons as LessonRow[] | null | undefined) ?? []).map((lesson) => ({
    lessonId: lesson.id,
    lessonTitle: normalizeTitle(lesson.title, 'Untitled lesson'),
    moduleTitle: moduleMap.get(lesson.module_id) ?? 'Untitled module',
    sections: sectionsByLesson.get(lesson.id) ?? [],
  }))
}

export async function auditLessons(
  supabase: SupabaseClient = createCurriculumSupabaseClient()
): Promise<LessonAuditResult[]> {
  const contexts = await fetchLessonAuditContext(supabase)
  return contexts
    .map((context) => ({
      lessonId: context.lessonId,
      missingSections: detectMissingSections(context.sections),
    }))
    .filter((result) => result.missingSections.length > 0)
}
