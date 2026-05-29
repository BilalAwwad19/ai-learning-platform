import type { PostgrestError, SupabaseClient } from '@supabase/supabase-js'

import { resolveKeyTermDisplayContent } from '@/lib/key-term-content'
import {
  buildRichKeyTermContent,
  buildTutorStyleExample,
  buildTutorStyleExplanation,
  serializeKeyTermContent,
} from '@/lib/lesson-content-quality'
import type { LessonDifficulty, LessonSection, LessonSectionType } from '@/lib/types'

export const GUIDED_PRACTICE_SECTION_TYPES: LessonSectionType[] = [
  'practice',
  'quiz',
]

export const LESSON_DISPLAY_SECTION_TYPES: LessonSectionType[] = [
  'objective',
  'explanation',
  'example',
  'key_term',
  'summary',
]

type LessonSectionRow = {
  id: string
  lesson_id: string
  type: string
  title: string | null
  content: string | null
  order: number | null
  created_at?: string
  updated_at?: string
}

const VALID_TYPES = new Set<string>([
  'objective',
  'explanation',
  'example',
  'key_term',
  'practice',
  'quiz',
  'summary',
])

/** Sections with null/invalid order sort after all numbered sections. */
const ORDER_AT_END = Number.MAX_SAFE_INTEGER

type FallbackLessonSectionContext = {
  id: string
  title?: string | null
  content?: string | null
  moduleTitle?: string | null
}

export class LessonSectionsFetchError extends Error {
  readonly lessonId: string
  readonly code?: string
  readonly details?: string
  readonly hint?: string

  constructor(
    lessonId: string,
    message: string,
    meta?: { code?: string; details?: string; hint?: string }
  ) {
    super(message)
    this.name = 'LessonSectionsFetchError'
    this.lessonId = lessonId
    this.code = meta?.code
    this.details = meta?.details
    this.hint = meta?.hint
  }
}

function logPostgrestError(
  label: string,
  error: PostgrestError,
  lessonId: string
): void {
  const payload = {
    lessonId,
    message: error.message,
    details: error.details,
    hint: error.hint,
    code: error.code,
  }
  console.error(label, payload)
  try {
    console.error(`${label} (serialized)`, JSON.stringify(error))
  } catch {
    console.error(`${label} (raw)`, error)
  }
}

function normalizeSection(row: LessonSectionRow): LessonSection | null {
  if (!row?.id || !row.lesson_id) return null
  const type = String(row.type ?? '').trim()
  if (!VALID_TYPES.has(type)) return null
  const rawOrder = row.order
  const order =
    typeof rawOrder === 'number' && Number.isFinite(rawOrder)
      ? rawOrder
      : ORDER_AT_END
  return {
    id: row.id,
    lesson_id: row.lesson_id,
    type: type as LessonSectionType,
    title: String(row.title ?? '').trim(),
    content: String(row.content ?? ''),
    order,
    created_at: row.created_at,
    updated_at: row.updated_at,
  }
}

export function sectionSortKey(section: LessonSection): number {
  if (typeof section.order === 'number' && Number.isFinite(section.order)) {
    return section.order
  }
  return ORDER_AT_END
}

/** Stable sort: order ASC, then id (frontend safety net). */
export function sortLessonSectionsByOrder(
  sections: LessonSection[]
): LessonSection[] {
  return [...sections].sort((a, b) => {
    const byOrder = sectionSortKey(a) - sectionSortKey(b)
    if (byOrder !== 0) return byOrder
    return a.id.localeCompare(b.id)
  })
}

/** Keep first occurrence per id — single render pipeline. */
export function dedupeLessonSectionsById(
  sections: LessonSection[]
): LessonSection[] {
  const seen = new Set<string>()
  const out: LessonSection[] = []
  for (const section of sections) {
    if (seen.has(section.id)) continue
    seen.add(section.id)
    out.push(section)
  }
  return out
}

export function normalizeLessonSectionsPipeline(
  sections: LessonSection[]
): LessonSection[] {
  return sortLessonSectionsByOrder(dedupeLessonSectionsById(sections))
}

/** Fetch all sections for a lesson, ordered for display. */
export async function fetchLessonSections(
  supabase: SupabaseClient,
  lessonId: string
): Promise<LessonSection[]> {
  const timestamp = new Date().toISOString()
  console.log('[lesson-sections] fetchLessonSections start', {
    lessonId,
    function: 'fetchLessonSections',
    timestamp,
  })

  const { data, error } = await supabase
    .from('lesson_sections')
    .select('*')
    .eq('lesson_id', lessonId)
    .order('order', { ascending: true })

  if (error) {
    logPostgrestError('[lesson-sections] fetch failed', error, lessonId)
    throw new LessonSectionsFetchError(
      lessonId,
      error.message || 'Failed to fetch lesson sections from Supabase',
      {
        code: error.code,
        details: error.details,
        hint: error.hint,
      }
    )
  }

  if (data === null) {
    console.warn('[lesson-sections] empty result for lessonId', lessonId)
    return []
  }

  if (data.length === 0) {
    console.warn('[lesson-sections] no rows for lessonId', lessonId)
  }

  const rows = data
    .map((row) => normalizeSection(row as LessonSectionRow))
    .filter((s): s is LessonSection => s !== null)

  return normalizeLessonSectionsPipeline(rows)
}

export function filterLessonSectionsByTypes(
  sections: LessonSection[],
  types: LessonSectionType[]
): LessonSection[] {
  const allowed = new Set(types)
  return sections.filter((s) => allowed.has(s.type))
}

export function getGuidedPracticeSections(
  sections: LessonSection[]
): LessonSection[] {
  return normalizeLessonSectionsPipeline(
    filterLessonSectionsByTypes(sections, GUIDED_PRACTICE_SECTION_TYPES)
  )
}

export function getLessonDisplaySections(
  sections: LessonSection[]
): LessonSection[] {
  return normalizeLessonSectionsPipeline(
    filterLessonSectionsByTypes(sections, LESSON_DISPLAY_SECTION_TYPES)
  )
}

export function sectionHasBody(section: LessonSection): boolean {
  return Boolean(section.content.trim() || section.title.trim())
}

export function lessonHasDisplayContent(sections: LessonSection[]): boolean {
  return getLessonDisplaySections(sections).some(sectionHasBody)
}

export function lessonHasGuidedPracticeContent(sections: LessonSection[]): boolean {
  return getGuidedPracticeSections(sections).some(sectionHasBody)
}

export type GuidedQuestionType =
  | 'what_does_this_do'
  | 'predict_output'
  | 'fix_the_code'
  | 'fill_missing_part'

export type StructuredPracticeQuizQuestion = {
  question: string
  expectedAnswers: string[]
  hints: string[]
  difficulty: LessonDifficulty
  /** Single concept tested (guided practice quality) */
  focusConcept?: string
  questionType?: GuidedQuestionType
  /** Snippet from lesson explanation the answer should align with */
  explanationRef?: string
}

export function serializeStructuredPracticeQuestion(
  payload: StructuredPracticeQuizQuestion
): string {
  return JSON.stringify({
    question: payload.question,
    expectedAnswers: payload.expectedAnswers,
    hints: payload.hints,
    difficulty: payload.difficulty,
    focusConcept: payload.focusConcept,
    questionType: payload.questionType,
    explanationRef: payload.explanationRef,
  })
}

function normalizeDifficulty(input: string | null | undefined): LessonDifficulty {
  if (input === 'intermediate' || input === 'advanced' || input === 'basic') return input
  return 'basic'
}

function normalizeStringArray(input: unknown): string[] {
  if (!Array.isArray(input)) return []
  return input
    .map((value) => (typeof value === 'string' ? value.trim() : ''))
    .filter(Boolean)
}

function parseStructuredFromJson(content: string): StructuredPracticeQuizQuestion | null {
  const trimmed = content.trim()
  if (!trimmed) return null

  const candidates = [trimmed]
  const fenced = trimmed.match(/```json\s*([\s\S]*?)```/i)
  if (fenced?.[1]) candidates.push(fenced[1].trim())

  for (const candidate of candidates) {
    try {
      const parsed = JSON.parse(candidate) as {
        question?: unknown
        expectedAnswers?: unknown
        hints?: unknown
        difficulty?: unknown
        focusConcept?: unknown
        questionType?: unknown
        explanationRef?: unknown
      }
      const question = typeof parsed.question === 'string' ? parsed.question.trim() : ''
      if (!question) continue
      const questionType = parsed.questionType
      const validTypes = new Set([
        'what_does_this_do',
        'predict_output',
        'fix_the_code',
        'fill_missing_part',
      ])
      return {
        question,
        expectedAnswers: normalizeStringArray(parsed.expectedAnswers),
        hints: normalizeStringArray(parsed.hints),
        difficulty: normalizeDifficulty(
          typeof parsed.difficulty === 'string' ? parsed.difficulty : null
        ),
        focusConcept:
          typeof parsed.focusConcept === 'string' ? parsed.focusConcept.trim() : undefined,
        questionType:
          typeof questionType === 'string' && validTypes.has(questionType)
            ? (questionType as GuidedQuestionType)
            : undefined,
        explanationRef:
          typeof parsed.explanationRef === 'string'
            ? parsed.explanationRef.trim()
            : undefined,
      }
    } catch {
      // not JSON
    }
  }

  return null
}

function parseStructuredFromKeyValue(content: string): StructuredPracticeQuizQuestion | null {
  const questionMatch = content.match(/question\s*:\s*(.+)/i)
  if (!questionMatch?.[1]) return null
  const expectedTypeMatch = content.match(/difficulty\s*:\s*(.+)/i)
  const hintMatch = content.match(/hint\s*:\s*(.+)/i)
  const expectedMatch = content.match(/expectedAnswers\s*:\s*(.+)/i)
  return {
    question: questionMatch[1].trim(),
    expectedAnswers: expectedMatch?.[1]
      ? expectedMatch[1]
          .split(',')
          .map((entry) => entry.trim())
          .filter(Boolean)
      : [],
    hints: hintMatch?.[1] ? [hintMatch[1].trim()] : [],
    difficulty: normalizeDifficulty(expectedTypeMatch?.[1]?.trim()),
  }
}

export function parseStructuredPracticeQuizQuestion(
  content: string
): StructuredPracticeQuizQuestion | null {
  return parseStructuredFromJson(content) ?? parseStructuredFromKeyValue(content)
}

export function buildFallbackPracticeQuizQuestion(args: {
  sectionType: 'practice' | 'quiz'
  explanationText?: string
  legacyContent?: string
  lessonTitle?: string
}): StructuredPracticeQuizQuestion {
  const baseExplanation = (args.explanationText ?? '').trim()
  const legacyContent = (args.legacyContent ?? '').trim()
  const lessonTitle = (args.lessonTitle ?? 'this lesson').trim()
  const fallbackQuestion =
    legacyContent.split('\n').find((line) => line.trim())?.trim() ||
    (args.sectionType === 'quiz'
      ? `What is the main idea of ${lessonTitle}?`
      : `Explain the main idea of ${lessonTitle} in your own words.`)

  const expected =
    baseExplanation.length > 0
      ? [baseExplanation.slice(0, 180)]
      : [`Core concept taught in ${lessonTitle}`]

  return {
    question: fallbackQuestion,
    expectedAnswers: expected,
    hints: [
      'Think about the explanation section.',
      baseExplanation.slice(0, 160) || `Focus on the main concept from ${lessonTitle}.`,
    ],
    difficulty: 'basic',
  }
}

export function resolveStructuredPracticeQuizQuestion(args: {
  sectionType: 'practice' | 'quiz'
  content: string
  explanationText?: string
  lessonTitle?: string
}): StructuredPracticeQuizQuestion {
  return (
    parseStructuredPracticeQuizQuestion(args.content) ??
    buildFallbackPracticeQuizQuestion({
      sectionType: args.sectionType,
      explanationText: args.explanationText,
      legacyContent: args.content,
      lessonTitle: args.lessonTitle,
    })
  )
}

export function buildFallbackLessonSections(
  lesson: FallbackLessonSectionContext
): LessonSection[] {
  const lessonTitle = String(lesson.title ?? '').trim() || 'this lesson'
  const moduleTitle = String(lesson.moduleTitle ?? '').trim() || 'this module'
  const baseExplanation = String(lesson.content ?? '').trim()
  const concepts: string[] = ['Core Concept', 'Guided Practice']
  const explanationText = buildTutorStyleExplanation({
    lessonTitle,
    moduleTitle,
    coreIdea:
      baseExplanation ||
      `This lesson introduces core concepts of ${moduleTitle} and how to apply them in practice.`,
    concepts,
  })

  const make = (
    type: LessonSectionType,
    order: number,
    title: string,
    content: string
  ): LessonSection => ({
    id: `${lesson.id}-fallback-${type}`,
    lesson_id: lesson.id,
    type,
    title,
    content,
    order,
  })

  const terms = concepts

  const sections: LessonSection[] = [
    make(
      'objective',
      10,
      "What you'll learn",
      `By the end of ${lessonTitle}, you will define ${terms.join(' and ')}, understand why the approach works, and avoid common mistakes.`
    ),
    make('explanation', 20, 'Core explanation', explanationText),
    make(
      'example',
      40,
      'Worked example',
      buildTutorStyleExample({ concepts: terms, lessonTitle, moduleTitle })
    ),
    make(
      'practice',
      50,
      'Practice',
      [
        `question: Explain ${terms[0]} in your own words using only this lesson.`,
        `expectedAnswers: ${explanationText.slice(0, 180)}`,
        'hint: Think about the explanation section.',
        'difficulty: basic',
      ].join('\n')
    ),
    make(
      'quiz',
      60,
      'Quick check',
      [
        `question: Which statement best matches ${terms[0]} as taught in "${lessonTitle}"?`,
        `expectedAnswers: ${explanationText.slice(0, 180)}`,
        'hint: Use only ideas from the explanation.',
        'difficulty: basic',
      ].join('\n')
    ),
    make(
      'summary',
      70,
      'Summary',
      `You reviewed ${terms.join(', ')} as the key ideas for ${lessonTitle}.`
    ),
  ]

  let order = 30
  for (const term of terms.slice(0, 2)) {
    sections.push(
      make(
        'key_term',
        order,
        term,
        serializeKeyTermContent(
          buildRichKeyTermContent(term, {
            lessonTitle,
            moduleTitle,
            explanationRef: explanationText,
          })
        )
      )
    )
    order += 1
  }

  return normalizeLessonSectionsPipeline(sections)
}

/** Grounding text for AI tutor / chat (all sections, ordered). */
export function aggregateLessonSectionsForPrompt(
  sections: LessonSection[]
): string {
  return normalizeLessonSectionsPipeline(sections)
    .filter(sectionHasBody)
    .map((s) => {
      const heading =
        s.type === 'key_term'
          ? `Key term: ${s.title.trim() || 'term'}`
          : s.title.trim() || s.type
      const body =
        s.type === 'key_term'
          ? resolveKeyTermDisplayContent(s.content, s.title)
          : s.content.trim()
      return `## ${heading} (${s.type})\n\n${body}`
    })
    .join('\n\n')
}
