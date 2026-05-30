/**
 * Standard lesson section structure enforcement.
 * Every lesson is normalized to a complete standalone unit before display or guided practice.
 */
import {
  GUIDED_NO_NEW_CONCEPTS_RULE,
  normalizeConceptToken,
  repairLessonConceptCoverage,
  scanLessonConceptCoverage,
} from '@/lib/lesson-concepts'
import {
  buildRichKeyTermContent,
  enrichLessonTeachingContent,
  serializeKeyTermContent,
} from '@/lib/lesson-content-quality'
import {
  normalizeLessonSectionsPipeline,
  sectionHasBody,
} from '@/lib/lesson-sections'
import type { LessonSection, LessonSectionType } from '@/lib/types'

export const STANDARD_LESSON_SECTION_TYPES: LessonSectionType[] = [
  'objective',
  'explanation',
  'key_term',
  'example',
  'practice',
  'quiz',
  'summary',
]

/** Required once per lesson (key_term may have multiple rows). */
export const REQUIRED_SINGLE_SECTION_TYPES: LessonSectionType[] = [
  'objective',
  'explanation',
  'example',
  'practice',
  'quiz',
  'summary',
]

export type LessonStructureContext = {
  lessonId: string
  lessonTitle?: string | null
  moduleTitle?: string | null
  legacyContent?: string | null
}

export type LessonStructurePrepareResult = {
  sections: LessonSection[]
  generatedTypes: LessonSectionType[]
  validation: LessonStructureValidation
}

export type LessonStructureValidation = {
  ok: boolean
  warnings: string[]
  conceptViolationsBySectionId: Record<string, string[]>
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
  'understand',
  'through',
  'these',
  'those',
  'which',
  'should',
  'could',
  'would',
  'also',
  'core',
  'introduces',
  'introduction',
  'explain',
  'explains',
  'example',
  'practice',
  'summary',
])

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

function extractVocabularyFromExplanation(
  explanation: string,
  lessonTitle: string,
  moduleTitle: string
): string[] {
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
    .map(([term]) => titleCaseTerm(term))

  if (ranked.length >= 1) return ranked.slice(0, 3)

  return ['Core Concept', 'Guided Practice'].slice(0, 2)
}

function getExplanationAnchor(
  sections: LessonSection[],
  context: LessonStructureContext
): string {
  const fromSection = sections.find(
    (s) => s.type === 'explanation' && sectionHasBody(s)
  )
  if (fromSection) {
    return `${fromSection.title}\n${fromSection.content}`.trim()
  }
  const legacy = String(context.legacyContent ?? '').trim()
  if (legacy) return legacy
  const lessonTitle = String(context.lessonTitle ?? '').trim() || 'this lesson'
  const moduleTitle = String(context.moduleTitle ?? '').trim() || 'this module'
  return `This lesson introduces core concepts of ${moduleTitle} and how they apply in ${lessonTitle}.`
}

function keyTermJson(
  term: string,
  explanation: string,
  context: LessonStructureContext
): string {
  return serializeKeyTermContent(
    buildRichKeyTermContent(term, {
      lessonTitle: context.lessonTitle?.trim() || 'this lesson',
      moduleTitle: context.moduleTitle?.trim() || 'this module',
      explanationRef: explanation,
    })
  )
}

function buildStructuredPracticeContent(
  sectionType: 'practice' | 'quiz',
  explanation: string,
  terms: string[],
  lessonTitle: string
): string {
  const focus =
    terms.length > 0
      ? terms.join(', ')
      : 'the main idea from the explanation'
  const question =
    sectionType === 'quiz'
      ? `Which statement best reflects ${focus} as taught in this lesson? Explain using only the explanation and key terms.`
      : `Explain ${focus} in your own words using only the explanation and key terms.`
  const expectedSnippet = explanation.slice(0, 220).trim()
  return [
    `question: ${question}`,
    `expectedAnswers: ${expectedSnippet || `Core ideas from ${lessonTitle}`}`,
    'hint: Think about the explanation section and defined key terms only.',
    'difficulty: basic',
  ].join('\n')
}

function makeGeneratedSection(
  context: LessonStructureContext,
  type: LessonSectionType,
  order: number,
  title: string,
  content: string
): LessonSection {
  return {
    id: `${context.lessonId}-generated-${type}-${order}`,
    lesson_id: context.lessonId,
    type,
    title,
    content,
    order,
  }
}

function sectionsOfType(
  sections: LessonSection[],
  type: LessonSectionType
): LessonSection[] {
  return sections.filter((s) => s.type === type)
}

/**
 * Inserts missing standard sections using explanation-derived fallbacks.
 */
export function enforceStandardLessonStructure(
  sections: LessonSection[],
  context: LessonStructureContext
): { sections: LessonSection[]; generatedTypes: LessonSectionType[] } {
  const lessonTitle = String(context.lessonTitle ?? '').trim() || 'this lesson'
  const moduleTitle = String(context.moduleTitle ?? '').trim() || 'this module'
  const explanation = getExplanationAnchor(sections, context)
  const vocabulary = extractVocabularyFromExplanation(
    explanation,
    lessonTitle,
    moduleTitle
  )

  const generatedTypes: LessonSectionType[] = []
  const out: LessonSection[] = []
  let order = 10

  const pushGenerated = (
    type: LessonSectionType,
    title: string,
    content: string
  ) => {
    generatedTypes.push(type)
    out.push(makeGeneratedSection(context, type, order, title, content))
    order += 1
  }

  const takeOrGenerate = (
    type: LessonSectionType,
    fallbackTitle: string,
    fallbackContent: string
  ) => {
    const existing = sectionsOfType(sections, type).filter(sectionHasBody)
    if (existing.length > 0) {
      for (const section of existing) {
        out.push({ ...section, order })
        order += 1
      }
      return
    }
    pushGenerated(type, fallbackTitle, fallbackContent)
  }

  takeOrGenerate(
    'objective',
    "What you'll learn",
    toSentence(
      `By the end of ${lessonTitle}, you will understand the core ideas from the explanation and apply them in practice.`
    )
  )

  takeOrGenerate('explanation', 'Core explanation', explanation)

  const existingKeyTerms = sectionsOfType(sections, 'key_term').filter(sectionHasBody)
  if (existingKeyTerms.length > 0) {
    for (const section of existingKeyTerms) {
      out.push({ ...section, order })
      order += 1
    }
  } else if (explanation.trim().length >= 40) {
    for (const term of vocabulary.slice(0, 2)) {
      generatedTypes.push('key_term')
      out.push(
        makeGeneratedSection(
          context,
          'key_term',
          order,
          term,
          keyTermJson(term, explanation, context)
        )
      )
      order += 1
    }
  }

  takeOrGenerate(
    'example',
    'Worked example',
    [
      `Example for ${lessonTitle}:`,
      `1) Identify the main idea: ${vocabulary[0] ?? 'the core concept'}.`,
      '2) Apply it in a simple scenario described in the explanation.',
      '3) Summarize why this approach matches the lesson objective.',
    ].join('\n')
  )

  takeOrGenerate(
    'practice',
    'Practice',
    buildStructuredPracticeContent('practice', explanation, vocabulary, lessonTitle)
  )

  takeOrGenerate(
    'quiz',
    'Quick check',
    buildStructuredPracticeContent('quiz', explanation, vocabulary, lessonTitle)
  )

  takeOrGenerate(
    'summary',
    'Summary',
    toSentence(
      `You reviewed ${vocabulary.slice(0, 3).join(', ') || 'the core ideas'} for ${lessonTitle} using only material from this lesson.`
    )
  )

  return {
    sections: normalizeLessonSectionsPipeline(out),
    generatedTypes,
  }
}

function termGroundedInExplanation(term: string, explanationCorpus: string): boolean {
  const normalized = normalizeConceptToken(term)
  if (!normalized) return true
  const corpus = explanationCorpus.toLowerCase()
  if (corpus.includes(normalized)) return true
  const parts = normalized.split(' ').filter((p) => p.length >= 4)
  return parts.some((part) => corpus.includes(part))
}

/**
 * Warn when practice/quiz/key_term introduce vocabulary not grounded in explanation.
 */
export function validateLessonStructureConcepts(
  sections: LessonSection[],
  context: LessonStructureContext,
  lessonDifficulty?: unknown
): LessonStructureValidation {
  const warnings: string[] = []
  const scan = scanLessonConceptCoverage(sections, lessonDifficulty)

  for (const [sectionId, violations] of Object.entries(scan.forbiddenBySectionId)) {
    warnings.push(
      `[${GUIDED_NO_NEW_CONCEPTS_RULE}] Section ${sectionId} introduces: ${violations.join(', ')}`
    )
  }

  for (const [sectionId, violations] of Object.entries(
    scan.validation.violationsBySectionId
  )) {
    if (scan.forbiddenBySectionId[sectionId]) continue
    warnings.push(
      `Section ${sectionId} uses untaught programming terms: ${violations.join(', ')}`
    )
  }

  const explanationCorpus = getExplanationAnchor(sections, context)
  for (const title of scan.catalog.keyTermTitles) {
    if (!termGroundedInExplanation(title, explanationCorpus)) {
      warnings.push(
        `Key term "${title}" is weakly grounded in explanation (lesson ${context.lessonId}).`
      )
    }
  }

  if (!sectionHasBody(sections.find((s) => s.type === 'explanation') ?? sections[0])) {
    warnings.push('Lesson has no explanation body; fallbacks may be in use.')
  }

  return {
    ok: scan.ok,
    warnings,
    conceptViolationsBySectionId: {
      ...scan.validation.violationsBySectionId,
      ...scan.forbiddenBySectionId,
    },
  }
}

function alignPracticeQuizToCurriculum(
  sections: LessonSection[],
  lessonDifficulty?: unknown
): LessonSection[] {
  const repaired = repairLessonConceptCoverage(sections, lessonDifficulty)
  if (repaired.repairs.length > 0) {
    console.log('[lesson-structure] concept coverage repairs', {
      taughtCount: repaired.catalog.taughtTerms.length,
      repairs: repaired.repairs.slice(0, 12),
    })
  }
  return repaired.sections
}

/**
 * Full lesson prep: standard structure → curriculum-safe practice/quiz → validate → sort.
 */
export function prepareLessonSections(
  sections: LessonSection[],
  context: LessonStructureContext,
  options?: { lessonDifficulty?: unknown; logWarnings?: boolean }
): LessonStructurePrepareResult {
  const structured = enforceStandardLessonStructure(sections, context)
  const taught = enrichLessonTeachingContent(structured.sections, context)
  if (taught.enrichedTypes.length > 0) {
    console.log('[lesson-structure] teaching content enriched', {
      lessonId: context.lessonId,
      enrichedTypes: taught.enrichedTypes,
    })
  }
  const aligned = alignPracticeQuizToCurriculum(
    taught.sections,
    options?.lessonDifficulty
  )
  const normalized = normalizeLessonSectionsPipeline(aligned)
  const validation = validateLessonStructureConcepts(
    normalized,
    context,
    options?.lessonDifficulty
  )

  if (options?.logWarnings !== false && validation.warnings.length > 0) {
    console.warn('[lesson-structure] concept alignment warnings', {
      lessonId: context.lessonId,
      warnings: validation.warnings,
      generatedTypes: structured.generatedTypes,
    })
  }

  return {
    sections: normalized,
    generatedTypes: structured.generatedTypes,
    validation,
  }
}

export function detectMissingStandardSections(
  sections: LessonSection[]
): LessonSectionType[] {
  const missing: LessonSectionType[] = []
  for (const type of REQUIRED_SINGLE_SECTION_TYPES) {
    if (!sections.some((s) => s.type === type && sectionHasBody(s))) {
      missing.push(type)
    }
  }
  return missing
}
