import { createClient, type SupabaseClient } from '@supabase/supabase-js'

import {
  buildRichKeyTermContent,
  buildTutorStyleExample,
  buildTutorStyleExplanation,
  serializeKeyTermContent,
} from '@/lib/lesson-content-quality'
import type { LessonSectionType } from '@/lib/types'
import {
  auditLessons,
  fetchLessonAuditContext,
  type LessonAuditContext,
  type LessonAuditResult,
} from '@/lib/curriculum/audit-lessons'

type LessonSectionInsertRow = {
  lesson_id: string
  type: LessonSectionType
  title: string
  content: string
  order: number
}

export type BackfilledLessonResult = {
  lessonId: string
  missingSections: string[]
  insertedCount: number
}

const STOP_WORDS = new Set([
  'this',
  'that',
  'with',
  'from',
  'into',
  'your',
  'their',
  'will',
  'have',
  'about',
  'lesson',
  'module',
  'course',
  'concept',
  'concepts',
  'using',
  'used',
  'learn',
  'build',
  'understand',
  'understanding',
  'through',
  'these',
  'those',
  'then',
  'than',
  'what',
  'when',
  'where',
  'while',
  'after',
  'before',
  'there',
  'which',
  'should',
  'could',
  'would',
  'about',
  'also',
  'core',
  'introduces',
  'introduction',
])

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

function toSentence(text: string): string {
  const compact = text.replace(/\s+/g, ' ').trim()
  if (!compact) return ''
  return /[.!?]$/.test(compact) ? compact : `${compact}.`
}

function titleCaseTerm(term: string): string {
  return term
    .split(' ')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ')
}

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
}

function extractKeyTermsFromExplanation(explanation: string, lessonTitle: string, moduleTitle: string): string[] {
  const banned = new Set([...tokenize(lessonTitle), ...tokenize(moduleTitle)])
  const frequencies = new Map<string, number>()
  for (const word of tokenize(explanation)) {
    if (word.length < 5) continue
    if (STOP_WORDS.has(word)) continue
    if (banned.has(word)) continue
    frequencies.set(word, (frequencies.get(word) ?? 0) + 1)
  }

  const ranked = [...frequencies.entries()]
    .sort((a, b) => {
      if (b[1] !== a[1]) return b[1] - a[1]
      return a[0].localeCompare(b[0])
    })
    .map(([term]) => term)

  const selected = ranked.slice(0, 3)
  if (selected.length >= 2) return selected.map(titleCaseTerm)

  const fallbacks = ['Concept Mapping', 'Guided Reasoning', 'Applied Practice']
  for (const fallback of fallbacks) {
    if (selected.length >= 2) break
    const lower = fallback.toLowerCase()
    if (!selected.some((term) => term.toLowerCase() === lower)) {
      selected.push(fallback)
    }
  }

  return selected.map(titleCaseTerm).slice(0, 3)
}

function buildFallbackExplanation(moduleTitle: string, lessonTitle: string): string {
  return buildTutorStyleExplanation({
    lessonTitle,
    moduleTitle,
    coreIdea: `This lesson introduces core concepts of ${moduleTitle}.`,
    concepts: ['Core Concept'],
  })
}

export function generateMissingLessonSections(context: LessonAuditContext): LessonSectionInsertRow[] {
  const safeExplanation = buildFallbackExplanation(
    context.moduleTitle,
    context.lessonTitle
  )

  const keyTerms = extractKeyTermsFromExplanation(
    safeExplanation,
    context.lessonTitle,
    context.moduleTitle
  )

  const practiceContent = [
    'Complete the following practice using only the key terms below:',
    ...keyTerms.map((term, idx) => `${idx + 1}. Explain ${term} in one sentence.`),
    ...keyTerms.map(
      (term, idx) => `${idx + 1 + keyTerms.length}. Write a short example that uses ${term}.`
    ),
  ].join('\n')

  const quizContent = [
    'Answer each question using the key terms from this lesson:',
    ...keyTerms.map(
      (term, idx) => `${idx + 1}. Which key term best matches this concept: ${term}?`
    ),
  ].join('\n')

  const rows: LessonSectionInsertRow[] = []
  let order = 0

  rows.push({
    lesson_id: context.lessonId,
    type: 'objective',
    title: 'Learning objective',
    content: toSentence(`Understand the core concepts of ${context.moduleTitle}`),
    order: order++,
  })

  rows.push({
    lesson_id: context.lessonId,
    type: 'explanation',
    title: context.lessonTitle,
    content: safeExplanation,
    order: order++,
  })

  rows.push({
    lesson_id: context.lessonId,
    type: 'example',
    title: 'Worked example',
    content: buildTutorStyleExample({
      concepts: keyTerms,
      lessonTitle: context.lessonTitle,
      moduleTitle: context.moduleTitle,
    }),
    order: order++,
  })

  for (const term of keyTerms) {
    rows.push({
      lesson_id: context.lessonId,
      type: 'key_term',
      title: term,
      content: serializeKeyTermContent(
        buildRichKeyTermContent(term, {
          lessonTitle: context.lessonTitle,
          moduleTitle: context.moduleTitle,
          explanationRef: safeExplanation,
        })
      ),
      order: order++,
    })
  }

  rows.push({
    lesson_id: context.lessonId,
    type: 'practice',
    title: 'Guided practice',
    content: practiceContent,
    order: order++,
  })

  rows.push({
    lesson_id: context.lessonId,
    type: 'quiz',
    title: 'Check your understanding',
    content: quizContent,
    order: order++,
  })

  rows.push({
    lesson_id: context.lessonId,
    type: 'summary',
    title: 'Summary',
    content: toSentence(
      `You reviewed ${keyTerms.join(', ')} as the key ideas for ${context.moduleTitle}`
    ),
    order: order++,
  })

  return rows
}

async function replaceLessonSections(
  supabase: SupabaseClient,
  lessonId: string,
  rows: LessonSectionInsertRow[]
): Promise<void> {
  const { error: deleteError } = await supabase
    .from('lesson_sections')
    .delete()
    .eq('lesson_id', lessonId)

  if (deleteError) {
    throw new Error(`[backfill-lessons] failed to delete sections for ${lessonId}: ${deleteError.message}`)
  }

  const { error: insertError } = await supabase.from('lesson_sections').insert(rows)
  if (insertError) {
    throw new Error(`[backfill-lessons] failed to insert sections for ${lessonId}: ${insertError.message}`)
  }
}

export async function backfillAllLessons(
  supabase: SupabaseClient = createCurriculumSupabaseClient()
): Promise<BackfilledLessonResult[]> {
  const [auditResults, contexts] = await Promise.all([
    auditLessons(supabase),
    fetchLessonAuditContext(supabase),
  ])

  const invalidMap = new Map<string, LessonAuditResult>(
    auditResults.map((item) => [item.lessonId, item])
  )

  const output: BackfilledLessonResult[] = []
  for (const context of contexts) {
    const audit = invalidMap.get(context.lessonId)
    if (!audit) continue

    const generatedRows = generateMissingLessonSections(context)
    await replaceLessonSections(supabase, context.lessonId, generatedRows)

    output.push({
      lessonId: context.lessonId,
      missingSections: audit.missingSections,
      insertedCount: generatedRows.length,
    })
  }

  return output
}
