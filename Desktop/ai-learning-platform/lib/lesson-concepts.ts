import {
  filterLessonSectionsByTypes,
  normalizeLessonSectionsPipeline,
  sectionHasBody,
} from '@/lib/lesson-sections'
import {
  CONCEPT_DEPTH_ORDER,
  effectiveConceptDepth,
  inferDepthFromKeyTerm,
  keyTermStructuredToMarkdown,
  maxConceptDepth,
  minConceptDepth,
  normalizeLessonDifficulty,
  parseKeyTermContent,
  type ConceptDepthLevel,
  type LessonDifficulty,
} from '@/lib/key-term-content'
import type { LessonSection, LessonSectionType } from '@/lib/types'

/** Sections that may introduce vocabulary for guided practice. */
export const CONCEPT_SOURCE_SECTION_TYPES: LessonSectionType[] = [
  'explanation',
  'example',
  'key_term',
]

export type { ConceptDepthLevel } from '@/lib/key-term-content'

export interface CurriculumConcept {
  term: string
  depth: ConceptDepthLevel
}

export interface CurriculumModel {
  concepts: CurriculumConcept[]
  allowedTerms: string[]
  /** Taught depth per term (from sections, before lesson cap) */
  depthByTerm: Record<string, ConceptDepthLevel>
  /** min(concept depth, lesson_difficulty) — used for question generation */
  effectiveDepthByTerm: Record<string, ConceptDepthLevel>
  /** Highest taught depth any concept reaches */
  lessonMaxDepth: ConceptDepthLevel
  /** Global lesson cap from lessons.lesson_difficulty */
  lessonDifficulty: LessonDifficulty
  /** Same as lessonDifficulty — max depth for any generated question */
  effectiveDepthCap: LessonDifficulty
}

/**
 * Python tokens that guided practice must not reference unless introduced
 * in concept-source sections (explanation, example, key_term).
 */
export const GUARDED_PROGRAMMING_TERMS = [
  'and',
  'as',
  'assert',
  'async',
  'await',
  'break',
  'class',
  'continue',
  'def',
  'del',
  'elif',
  'else',
  'except',
  'False',
  'finally',
  'for',
  'from',
  'global',
  'if',
  'import',
  'in',
  'is',
  'lambda',
  'None',
  'nonlocal',
  'not',
  'or',
  'pass',
  'raise',
  'return',
  'True',
  'try',
  'while',
  'with',
  'yield',
] as const

export type GuidedSectionConceptValidation = {
  content: string
  violations: string[]
  adjusted: boolean
  depthViolations?: string[]
}

export function normalizeConceptToken(raw: string): string {
  return raw.trim().toLowerCase().replace(/\s+/g, ' ')
}

/** Safety rule: guided questions must not introduce vocabulary outside this catalog. */
export const GUIDED_NO_NEW_CONCEPTS_RULE =
  'Guided practice and quiz may only reference concepts taught in explanation, example, or key_term sections.'

const VOCAB_STOP_WORDS = new Set([
  'about',
  'after',
  'also',
  'answer',
  'answers',
  'apply',
  'because',
  'before',
  'being',
  'below',
  'between',
  'check',
  'complete',
  'concept',
  'concepts',
  'could',
  'define',
  'describe',
  'during',
  'each',
  'explain',
  'first',
  'following',
  'from',
  'give',
  'have',
  'here',
  'into',
  'lesson',
  'main',
  'match',
  'module',
  'must',
  'only',
  'other',
  'practice',
  'question',
  'questions',
  'review',
  'section',
  'short',
  'should',
  'simple',
  'statement',
  'summarize',
  'than',
  'that',
  'their',
  'there',
  'these',
  'think',
  'this',
  'those',
  'through',
  'using',
  'what',
  'when',
  'where',
  'which',
  'while',
  'will',
  'with',
  'words',
  'would',
  'write',
  'your',
])

export type TaughtConceptCatalog = {
  curriculum: CurriculumModel
  /** Normalized terms that guided practice may reference */
  taughtTerms: string[]
  keyTermTitles: string[]
  programmingTerms: string[]
  vocabularyTerms: string[]
  explanationCorpus: string
}

export type ConceptCoverageRepair = {
  term: string
  action: 'explain' | 'simplify' | 'remove'
  sectionId?: string
}

export type ConceptCoverageScan = {
  catalog: TaughtConceptCatalog
  ok: boolean
  forbiddenBySectionId: Record<string, string[]>
  validation: GuidedPlanValidationDetail
}

function isVocabStopWord(token: string): boolean {
  const n = normalizeConceptToken(token)
  return !n || n.length < 4 || VOCAB_STOP_WORDS.has(n)
}

function extractProseVocabulary(text: string): string[] {
  const tokens = new Set<string>()
  const words = text
    .toLowerCase()
    .replace(/[^a-z0-9\s_-]/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
  for (const word of words) {
    if (isVocabStopWord(word)) continue
    if (word.length >= 5) tokens.add(normalizeConceptToken(word))
  }
  return [...tokens]
}

function extractBoldAndQuotedTerms(text: string): string[] {
  const terms = new Set<string>()
  for (const match of text.matchAll(/\*\*([^*]+)\*\*/g)) {
    const value = normalizeConceptToken(match[1] ?? '')
    if (value.length >= 3) terms.add(value)
  }
  for (const match of text.matchAll(/"([^"]{3,48})"/g)) {
    const value = normalizeConceptToken(match[1] ?? '')
    if (value.length >= 3) terms.add(value)
  }
  return [...terms]
}

function termInCorpus(term: string, corpus: string): boolean {
  const normalized = normalizeConceptToken(term)
  if (!normalized) return true
  const lower = corpus.toLowerCase()
  if (lower.includes(normalized)) return true
  return normalized
    .split(' ')
    .filter((part) => part.length >= 4)
    .some((part) => lower.includes(part))
}

function isTermTaught(term: string, catalog: TaughtConceptCatalog): boolean {
  const normalized = normalizeConceptToken(term)
  if (!normalized) return true
  const taught = new Set(catalog.taughtTerms.map(normalizeConceptToken))
  if (taught.has(normalized)) return true
  return normalized
    .split(' ')
    .filter((part) => part.length >= 3)
    .every((part) => taught.has(part) || termInCorpus(part, catalog.explanationCorpus))
}

/**
 * Scans explanation, example, and key_term sections for the full taught concept catalog.
 */
export function extractTaughtConceptCatalog(
  sections: LessonSection[],
  lessonDifficultyInput?: unknown
): TaughtConceptCatalog {
  const curriculum = buildCurriculumModel(sections, lessonDifficultyInput)
  const taught = new Set<string>(curriculum.allowedTerms.map(normalizeConceptToken))
  const keyTermTitles: string[] = []
  const programmingTerms = new Set<string>()
  const vocabularyTerms = new Set<string>()
  const explanationParts: string[] = []

  for (const section of getConceptSourceSections(sections)) {
    const body =
      section.type === 'key_term'
        ? (() => {
            const structured = parseKeyTermContent(section.content)
            return structured
              ? keyTermStructuredToMarkdown(structured, section.title)
              : section.content
          })()
        : section.content
    const text = `${section.title}\n${body}`
    explanationParts.push(text)

    if (section.type === 'key_term') {
      const title = normalizeConceptToken(section.title)
      if (title) {
        keyTermTitles.push(title)
        taught.add(title)
        for (const part of title.split(' ')) {
          if (part.length >= 4) taught.add(part)
        }
      }
    }

    for (const term of extractTermsFromSectionBody(section)) {
      taught.add(term)
      programmingTerms.add(term)
    }
    for (const term of extractProseVocabulary(text)) {
      taught.add(term)
      vocabularyTerms.add(term)
    }
    for (const term of extractBoldAndQuotedTerms(text)) {
      taught.add(term)
      vocabularyTerms.add(term)
    }
  }

  return {
    curriculum,
    taughtTerms: [...taught].filter(Boolean).sort((a, b) => a.localeCompare(b)),
    keyTermTitles: [...new Set(keyTermTitles)],
    programmingTerms: [...programmingTerms].sort((a, b) => a.localeCompare(b)),
    vocabularyTerms: [...vocabularyTerms].sort((a, b) => a.localeCompare(b)),
    explanationCorpus: explanationParts.join('\n\n'),
  }
}

/**
 * Finds concepts referenced in guided text that were not taught in source sections.
 */
export function findForbiddenConceptsInGuidedText(
  text: string,
  catalog: TaughtConceptCatalog
): string[] {
  const forbidden = new Set<string>()

  for (const term of extractProgrammingTermsFromText(text)) {
    if (!isTermTaught(term, catalog)) forbidden.add(term)
  }

  for (const term of extractBoldAndQuotedTerms(text)) {
    if (!isTermTaught(term, catalog)) forbidden.add(term)
  }

  for (const term of extractProseVocabulary(text)) {
    if (!isTermTaught(term, catalog)) forbidden.add(term)
  }

  for (const title of catalog.keyTermTitles) {
    const re = new RegExp(
      `\\b${title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`,
      'i'
    )
    if (re.test(text) && !isTermTaught(title, catalog)) {
      forbidden.add(title)
    }
  }

  return [...forbidden]
}

export function scanLessonConceptCoverage(
  sections: LessonSection[],
  lessonDifficultyInput?: unknown
): ConceptCoverageScan {
  const catalog = extractTaughtConceptCatalog(sections, lessonDifficultyInput)
  const forbiddenBySectionId: Record<string, string[]> = {}
  const practiceTypes = new Set<LessonSectionType>(['practice', 'quiz'])

  for (const section of sections) {
    if (!practiceTypes.has(section.type) || !sectionHasBody(section)) continue
    const forbidden = findForbiddenConceptsInGuidedText(section.content, catalog)
    if (forbidden.length > 0) forbiddenBySectionId[section.id] = forbidden
  }

  const validation = validateGuidedPlanConceptsDetailed(
    sections,
    catalog.taughtTerms,
    lessonDifficultyInput
  )

  return {
    catalog,
    ok:
      Object.keys(forbiddenBySectionId).length === 0 &&
      validation.ok,
    forbiddenBySectionId,
    validation,
  }
}

function buildInlineConceptExplanation(term: string): string {
  const label = term
    .split(' ')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ')
  return `- **${label}**: core vocabulary used in this lesson's practice and quiz.`
}

function introduceConceptsInExplanation(
  sections: LessonSection[],
  terms: string[]
): LessonSection[] {
  const unique = [...new Set(terms.map(normalizeConceptToken).filter(Boolean))]
  if (unique.length === 0) return sections

  const block = [
    '',
    '_The following ideas were added so practice questions only use taught vocabulary:_',
    ...unique.map(buildInlineConceptExplanation),
  ].join('\n')

  let applied = false
  return sections.map((section) => {
    if (section.type !== 'explanation' || applied) return section
    applied = true
    return {
      ...section,
      content: `${section.content.trim()}${block}`,
    }
  })
}

function simplifyLineForTaughtConcepts(
  line: string,
  forbidden: string[],
  catalog: TaughtConceptCatalog
): string {
  const focus =
    catalog.keyTermTitles.slice(0, 2).join(', ') ||
    catalog.vocabularyTerms.slice(0, 4).join(', ') ||
    'the lesson concepts'
  void forbidden
  return `- In your own words, explain **${focus}** using only the explanation, examples, and key terms from this lesson.`
}

/**
 * Repairs practice/quiz so they cannot introduce new concepts (explain → simplify → remove).
 */
export function repairLessonConceptCoverage(
  sections: LessonSection[],
  lessonDifficultyInput?: unknown
): {
  sections: LessonSection[]
  catalog: TaughtConceptCatalog
  repairs: ConceptCoverageRepair[]
} {
  let working = normalizeLessonSectionsPipeline(sections)
  const repairs: ConceptCoverageRepair[] = []
  const practiceTypes = new Set<LessonSectionType>(['practice', 'quiz'])

  for (let pass = 0; pass < 3; pass++) {
    let catalog = extractTaughtConceptCatalog(working, lessonDifficultyInput)
    let changed = false

    for (const section of working) {
      if (!practiceTypes.has(section.type) || !sectionHasBody(section)) continue

      let forbidden = findForbiddenConceptsInGuidedText(section.content, catalog)
      if (forbidden.length === 0) continue

      const needsExplanation = forbidden.filter(
        (term) => !termInCorpus(term, catalog.explanationCorpus)
      )
      if (needsExplanation.length > 0) {
        working = introduceConceptsInExplanation(working, needsExplanation)
        for (const term of needsExplanation) {
          repairs.push({ term, action: 'explain' })
        }
        catalog = extractTaughtConceptCatalog(working, lessonDifficultyInput)
        changed = true
        forbidden = findForbiddenConceptsInGuidedText(section.content, catalog)
      }

      if (forbidden.length === 0) continue

      const lines = section.content.split('\n')
      const sanitized: string[] = []
      for (const line of lines) {
        if (!line.trim()) {
          sanitized.push(line)
          continue
        }
        const lineForbidden = findForbiddenConceptsInGuidedText(line, catalog)
        if (lineForbidden.length === 0) {
          sanitized.push(line)
          continue
        }
        const simplified = simplifyLineForTaughtConcepts(line, lineForbidden, catalog)
        const stillForbidden = findForbiddenConceptsInGuidedText(simplified, catalog)
        if (stillForbidden.length === 0) {
          sanitized.push(simplified)
          for (const term of lineForbidden) {
            repairs.push({ term, action: 'simplify', sectionId: section.id })
          }
        } else {
          for (const term of lineForbidden) {
            repairs.push({ term, action: 'remove', sectionId: section.id })
          }
        }
        changed = true
      }

      let nextContent = sanitized.join('\n').trim()
      const enforced = enforceGuidedSectionCurriculum(
        nextContent,
        catalog.curriculum,
        section.title
      )
      nextContent = enforced.content
      if (enforced.violations.length > 0) {
        for (const term of enforced.violations) {
          repairs.push({ term, action: 'simplify', sectionId: section.id })
        }
        changed = true
      }

      working = working.map((s) =>
        s.id === section.id ? { ...s, content: nextContent } : s
      )
    }

    if (!changed) break
  }

  const catalog = extractTaughtConceptCatalog(working, lessonDifficultyInput)
  const practiceRaw = working.filter(
    (s) => practiceTypes.has(s.type) && sectionHasBody(s)
  )
  const strictPractice = processPracticeSectionsForPlan(
    practiceRaw,
    catalog.curriculum,
    'strict'
  )
  const practiceById = new Map(strictPractice.map((s) => [s.id, s]))
  working = working.map((s) => practiceById.get(s.id) ?? s)

  const scan = scanLessonConceptCoverage(working, lessonDifficultyInput)
  if (!scan.ok) {
    const safe = buildSafeFallbackPracticeSections(
      working.filter((s) => practiceTypes.has(s.type)),
      catalog.curriculum
    )
    const safeById = new Map(safe.sections.map((s) => [s.id, s]))
    working = working.map((s) => safeById.get(s.id) ?? s)
    for (const section of safe.sections) {
      repairs.push({
        term: 'all',
        action: 'simplify',
        sectionId: section.id,
      })
    }
  }

  return {
    sections: normalizeLessonSectionsPipeline(working),
    catalog: extractTaughtConceptCatalog(working, lessonDifficultyInput),
    repairs,
  }
}

export function getConceptSourceSections(
  sections: LessonSection[]
): LessonSection[] {
  return normalizeLessonSectionsPipeline(
    filterLessonSectionsByTypes(sections, CONCEPT_SOURCE_SECTION_TYPES)
  ).filter(sectionHasBody)
}

function extractBacktickTerms(markdown: string): string[] {
  const terms: string[] = []
  const inline = markdown.matchAll(/`([^`\n]+)`/g)
  for (const match of inline) {
    const value = match[1]?.trim()
    if (value && /^[A-Za-z_][\w]*$/.test(value)) {
      terms.push(normalizeConceptToken(value))
    }
  }
  return terms
}

function extractCodeBlockTerms(markdown: string): string[] {
  const terms: string[] = []
  const blocks = markdown.matchAll(/```[\w]*\n([\s\S]*?)```/g)
  for (const block of blocks) {
    const code = block[1] ?? ''
    const identifiers = code.matchAll(/\b[A-Za-z_][\w]*\b/g)
    for (const idMatch of identifiers) {
      terms.push(normalizeConceptToken(idMatch[0]))
    }
  }
  return terms
}

/** Programming terms explicitly present as whole words in text. */
export function extractProgrammingTermsFromText(text: string): string[] {
  const found = new Set<string>()
  const lower = text.toLowerCase()
  for (const term of GUARDED_PROGRAMMING_TERMS) {
    const re = new RegExp(`\\b${term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i')
    if (re.test(lower)) {
      found.add(normalizeConceptToken(term))
    }
  }
  return [...found]
}

function extractTermsFromSectionBody(section: LessonSection): string[] {
  let body = section.content
  if (section.type === 'key_term') {
    const structured = parseKeyTermContent(section.content)
    if (structured) {
      body = keyTermStructuredToMarkdown(structured, section.title)
    }
  }
  const text = `${section.title}\n${body}`
  const terms = new Set<string>()
  if (section.type === 'key_term') {
    const title = normalizeConceptToken(section.title)
    if (title) terms.add(title)
  }
  for (const t of extractProgrammingTermsFromText(text)) terms.add(t)
  for (const t of extractBacktickTerms(text)) terms.add(t)
  for (const t of extractCodeBlockTerms(text)) terms.add(t)
  return [...terms]
}

/** Infer depth from prose in explanation / example sections. */
export function inferDepthFromSectionText(text: string): ConceptDepthLevel {
  const lower = text.toLowerCase()
  if (
    /\b(edge case|corner case|nested loop|nested loops|infinite loop|what happens if|exception handling|multiple break)\b/.test(
      lower
    )
  ) {
    return 'advanced'
  }
  if (
    /\b(for|while)\b/.test(lower) &&
    /\b(if|elif|else)\b/.test(lower)
  ) {
    return 'intermediate'
  }
  if (/\b(for|while)\b/.test(lower) || /\b(if|elif)\b/.test(lower)) {
    return 'intermediate'
  }
  return 'basic'
}

function setTermDepth(
  map: Map<string, ConceptDepthLevel>,
  term: string,
  depth: ConceptDepthLevel
): void {
  const key = normalizeConceptToken(term)
  if (!key) return
  const existing = map.get(key)
  map.set(key, existing ? maxConceptDepth(existing, depth) : depth)
}

/**
 * Builds allowed concepts with per-term depth from explanation, example, and key_term.
 */
export function buildCurriculumModel(
  sections: LessonSection[],
  lessonDifficultyInput?: unknown
): CurriculumModel {
  const lessonDifficulty = normalizeLessonDifficulty(lessonDifficultyInput)
  const effectiveDepthCap = lessonDifficulty

  const depthByTerm = new Map<string, ConceptDepthLevel>()

  for (const section of getConceptSourceSections(sections)) {
    if (section.type === 'key_term') {
      const structured = parseKeyTermContent(section.content)
      const title = normalizeConceptToken(section.title)
      if (structured) {
        const depth = inferDepthFromKeyTerm(structured)
        if (title) setTermDepth(depthByTerm, title, depth)
        for (const term of extractTermsFromSectionBody(section)) {
          setTermDepth(depthByTerm, term, depth)
        }
        continue
      }
    }

    const sectionDepth = inferDepthFromSectionText(
      section.type === 'key_term'
        ? section.content
        : `${section.title}\n${section.content}`
    )
    for (const term of extractTermsFromSectionBody(section)) {
      setTermDepth(depthByTerm, term, sectionDepth)
    }
  }

  const concepts: CurriculumConcept[] = [...depthByTerm.entries()]
    .map(([term, depth]) => ({ term, depth }))
    .sort((a, b) => a.term.localeCompare(b.term))

  let lessonMaxDepth: ConceptDepthLevel = 'basic'
  for (const c of concepts) {
    lessonMaxDepth = maxConceptDepth(lessonMaxDepth, c.depth)
  }

  const depthRecord: Record<string, ConceptDepthLevel> = {}
  const effectiveDepthByTerm: Record<string, ConceptDepthLevel> = {}
  for (const c of concepts) {
    depthRecord[c.term] = c.depth
    effectiveDepthByTerm[c.term] = effectiveConceptDepth(
      c.depth,
      lessonDifficulty
    )
  }

  return {
    concepts,
    allowedTerms: concepts.map((c) => c.term),
    depthByTerm: depthRecord,
    effectiveDepthByTerm,
    lessonMaxDepth,
    lessonDifficulty,
    effectiveDepthCap,
  }
}

/** @deprecated Use buildCurriculumModel().allowedTerms */
export function buildAllowedConcepts(
  sections: LessonSection[],
  lessonDifficulty?: unknown
): string[] {
  return buildCurriculumModel(sections, lessonDifficulty).allowedTerms
}

export function findUndefinedConceptsInText(
  text: string,
  allowedConcepts: string[],
  catalog?: TaughtConceptCatalog
): string[] {
  if (catalog) return findForbiddenConceptsInGuidedText(text, catalog)
  const allowed = new Set(allowedConcepts.map(normalizeConceptToken))
  const mentioned = extractProgrammingTermsFromText(text)
  return mentioned.filter((term) => !allowed.has(term))
}

const ADVANCED_QUESTION_RE =
  /\b(edge case|corner case|nested|infinite loop|what happens if|optimize|time complexity|exception|multiple break|break out of nested|continue in nested)\b/i

const INTERMEDIATE_QUESTION_RE =
  /\b(combine|combining|both loop|for and while|while and for|nested|elif chain|multiple condition|trace|predict the output|what prints)\b/i

/** Heuristic difficulty of a practice/quiz line. */
export function assessLineDifficulty(line: string): ConceptDepthLevel {
  const text = line.trim()
  if (!text) return 'basic'
  if (ADVANCED_QUESTION_RE.test(text)) return 'advanced'
  if (INTERMEDIATE_QUESTION_RE.test(text)) return 'intermediate'
  return 'basic'
}

/** Strictest effective depth among concepts referenced on this line. */
function maxAllowedDepthForLine(
  line: string,
  curriculum: CurriculumModel
): ConceptDepthLevel {
  const terms = extractProgrammingTermsFromText(line)
  if (terms.length === 0) {
    return curriculum.effectiveDepthCap
  }

  let cap: ConceptDepthLevel = 'advanced'
  let matched = false
  for (const term of terms) {
    const depth = curriculum.effectiveDepthByTerm[normalizeConceptToken(term)]
    if (!depth) continue
    matched = true
    cap = cap === 'advanced' ? depth : minConceptDepth(cap, depth)
  }
  const termCap = matched ? cap : curriculum.effectiveDepthCap
  return minConceptDepth(termCap, curriculum.effectiveDepthCap)
}

function downgradeLineToDepth(
  line: string,
  targetDepth: ConceptDepthLevel,
  curriculum: CurriculumModel
): string {
  const terms = extractProgrammingTermsFromText(line).filter(
    (t) => curriculum.effectiveDepthByTerm[t]
  )
  const focus =
    terms.length > 0 ? terms.join(', ') : 'the lesson concepts'

  if (targetDepth === 'basic') {
    return `- In your own words, define **${focus}** using the lesson definition. Give one simple example from the lesson text only.`
  }
  if (targetDepth === 'intermediate') {
    return `- Explain how **${focus}** works in a for loop and in a while loop using lesson examples (no edge cases).`
  }
  return line
}

function buildDepthAwareFallbackBody(
  curriculum: CurriculumModel,
  sectionTitle: string
): string {
  const label = sectionTitle.trim() || 'Practice'
  const cap = curriculum.effectiveDepthCap
  const focus =
    curriculum.allowedTerms.slice(0, 6).join(', ') ||
    'the concepts from this lesson'

  if (cap === 'basic') {
    return [
      `## ${label} (lesson cap: basic)`,
      '',
      `Practice at **basic** depth only for: ${focus}.`,
      '',
      '1. State the definition in your own words.',
      '2. Give one simple example from the lesson.',
      '3. Do not ask about nested loops, edge cases, or combining multiple advanced ideas.',
    ].join('\n')
  }

  if (cap === 'intermediate') {
    return [
      `## ${label} (lesson cap: intermediate)`,
      '',
      `Practice for: ${focus}.`,
      '',
      '1. Explain concepts using lesson examples with loops and conditions.',
      '2. Do not use edge-case or nested-loop scenarios.',
    ].join('\n')
  }

  return [
    `## ${label} (lesson cap: advanced)`,
    '',
    `Practice for: ${focus} at the depth taught in the lesson.`,
  ].join('\n')
}

function buildFallbackPracticeBody(
  allowedConcepts: string[],
  sectionTitle: string
): string {
  const label = sectionTitle.trim() || 'Practice'
  const conceptList =
    allowedConcepts.length > 0
      ? allowedConcepts.join(', ')
      : 'the concepts introduced in the explanation and examples above'
  return [
    `## ${label} (curriculum-aligned)`,
    '',
    `Answer using **only** concepts already introduced in this lesson: ${conceptList}.`,
    '',
    'In your own words, explain how each concept works and give a short example. Do not use Python features that were not covered in the lesson text.',
  ].join('\n')
}

function sanitizeLineForTerm(line: string, term: string): string | null {
  const re = new RegExp(`\\b${term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i')
  if (!re.test(line)) return line
  return null
}

/**
 * Downgrades or removes lines whose difficulty exceeds concept depth.
 */
export function enforceGuidedSectionDepth(
  content: string,
  curriculum: CurriculumModel,
  sectionTitle: string
): GuidedSectionConceptValidation {
  const lines = content.split('\n')
  const depthViolations: string[] = []
  const outLines: string[] = []

  for (const line of lines) {
    if (!line.trim()) {
      outLines.push(line)
      continue
    }

    const lineDifficulty = assessLineDifficulty(line)
    const allowedDepth = maxAllowedDepthForLine(line, curriculum)

    const exceedsConceptCap =
      CONCEPT_DEPTH_ORDER[lineDifficulty] > CONCEPT_DEPTH_ORDER[allowedDepth]
    const basicLessonBlocksNonBasic =
      curriculum.lessonDifficulty === 'basic' && lineDifficulty !== 'basic'

    if (exceedsConceptCap || basicLessonBlocksNonBasic) {
      const targetDepth = basicLessonBlocksNonBasic
        ? 'basic'
        : allowedDepth
      depthViolations.push(
        `${lineDifficulty} question exceeds cap (allowed ${targetDepth}, lesson ${curriculum.lessonDifficulty}): ${line.slice(0, 80)}`
      )
      outLines.push(downgradeLineToDepth(line, targetDepth, curriculum))
    } else {
      outLines.push(line)
    }
  }

  let sanitized = outLines.join('\n').trim()
  let adjusted = depthViolations.length > 0

  if (!sanitized) {
    sanitized = buildDepthAwareFallbackBody(curriculum, sectionTitle)
    adjusted = true
  }

  return {
    content: sanitized,
    violations: [],
    adjusted,
    depthViolations,
  }
}

/**
 * Rewrites guided practice/quiz copy so it does not reference undefined concepts.
 */
export function enforceGuidedSectionConcepts(
  content: string,
  allowedConcepts: string[],
  sectionTitle: string,
  catalog?: TaughtConceptCatalog
): GuidedSectionConceptValidation {
  const violations = findUndefinedConceptsInText(
    content,
    allowedConcepts,
    catalog
  )
  if (violations.length === 0) {
    return { content, violations: [], adjusted: false }
  }

  const lines = content.split('\n')
  const sanitizedLines: string[] = []

  for (const line of lines) {
    let keep = line
    for (const term of violations) {
      const next = sanitizeLineForTerm(keep, term)
      if (next === null) {
        keep = ''
        break
      }
      keep = next
    }
    if (keep.trim()) sanitizedLines.push(keep)
  }

  let sanitized = sanitizedLines.join('\n').trim()
  const stillViolates =
    sanitized.length > 0 &&
    findUndefinedConceptsInText(sanitized, allowedConcepts, catalog).length > 0

  if (!sanitized || stillViolates) {
    sanitized = buildFallbackPracticeBody(allowedConcepts, sectionTitle)
  } else {
    sanitized = [
      '_This activity was adjusted to use only concepts defined in the lesson._',
      '',
      sanitized,
    ].join('\n')
  }

  return {
    content: sanitized,
    violations,
    adjusted: true,
  }
}

/** Concept allow-list + depth alignment for guided sections. */
export function enforceGuidedSectionCurriculum(
  content: string,
  curriculum: CurriculumModel,
  sectionTitle: string,
  catalog?: TaughtConceptCatalog
): GuidedSectionConceptValidation {
  const conceptPass = enforceGuidedSectionConcepts(
    content,
    catalog?.taughtTerms ?? curriculum.allowedTerms,
    sectionTitle,
    catalog
  )
  const depthPass = enforceGuidedSectionDepth(
    conceptPass.content,
    curriculum,
    sectionTitle
  )
  return {
    content: depthPass.content,
    violations: conceptPass.violations,
    adjusted: conceptPass.adjusted || depthPass.adjusted,
    depthViolations: depthPass.depthViolations,
  }
}

export type GuidedPlanValidationDetail = {
  ok: boolean
  violationsBySectionId: Record<string, string[]>
  detectedBySectionId: Record<string, string[]>
  allForbidden: string[]
}

export function extractConceptsInText(
  text: string,
  allowedConcepts: string[],
  catalog?: TaughtConceptCatalog
): { allowedMentioned: string[]; forbiddenMentioned: string[] } {
  if (catalog) {
    const forbiddenMentioned = findForbiddenConceptsInGuidedText(text, catalog)
    const taught = new Set(catalog.taughtTerms.map(normalizeConceptToken))
    const allowedMentioned = [
      ...extractProgrammingTermsFromText(text),
      ...extractProseVocabulary(text),
    ]
      .map(normalizeConceptToken)
      .filter((term) => taught.has(term) && !forbiddenMentioned.includes(term))
    return {
      allowedMentioned: [...new Set(allowedMentioned)],
      forbiddenMentioned,
    }
  }

  const allowedSet = new Set(allowedConcepts.map(normalizeConceptToken))
  const mentioned = extractProgrammingTermsFromText(text)
  const allowedMentioned: string[] = []
  const forbiddenMentioned: string[] = []
  for (const term of mentioned) {
    const n = normalizeConceptToken(term)
    if (allowedSet.has(n)) allowedMentioned.push(n)
    else forbiddenMentioned.push(n)
  }
  return {
    allowedMentioned: [...new Set(allowedMentioned)],
    forbiddenMentioned: [...new Set(forbiddenMentioned)],
  }
}

export function validateGuidedPlanConcepts(
  sections: LessonSection[],
  allowedConcepts: string[]
): { ok: boolean; violationsBySectionId: Record<string, string[]> } {
  const detail = validateGuidedPlanConceptsDetailed(sections, allowedConcepts)
  return {
    ok: detail.ok,
    violationsBySectionId: detail.violationsBySectionId,
  }
}

export function validateGuidedPlanConceptsDetailed(
  sections: LessonSection[],
  allowedConcepts: string[],
  lessonDifficultyInput?: unknown
): GuidedPlanValidationDetail {
  const catalog = extractTaughtConceptCatalog(sections, lessonDifficultyInput)
  const violationsBySectionId: Record<string, string[]> = {}
  const detectedBySectionId: Record<string, string[]> = {}
  const practiceTypes = new Set<LessonSectionType>(['practice', 'quiz'])
  const allForbidden = new Set<string>()

  for (const section of sections) {
    if (!practiceTypes.has(section.type) || !sectionHasBody(section)) continue
    const { allowedMentioned, forbiddenMentioned } = extractConceptsInText(
      section.content,
      catalog.taughtTerms.length > 0 ? catalog.taughtTerms : allowedConcepts,
      catalog
    )
    detectedBySectionId[section.id] = [
      ...allowedMentioned.map((t) => `allowed:${t}`),
      ...forbiddenMentioned.map((t) => `forbidden:${t}`),
    ]
    if (forbiddenMentioned.length > 0) {
      violationsBySectionId[section.id] = forbiddenMentioned
      for (const f of forbiddenMentioned) allForbidden.add(f)
    }
  }

  return {
    ok: Object.keys(violationsBySectionId).length === 0,
    violationsBySectionId,
    detectedBySectionId,
    allForbidden: [...allForbidden],
  }
}

function stripLinesContainingForbiddenTerms(
  content: string,
  forbidden: string[]
): string {
  if (forbidden.length === 0) return content
  return content
    .split('\n')
    .filter((line) => {
      if (!line.trim()) return true
      return !forbidden.some((term) => {
        const re = new RegExp(
          `\\b${term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`,
          'i'
        )
        return re.test(line)
      })
    })
    .join('\n')
}

function buildStrictConstraintPreamble(
  curriculum: CurriculumModel,
  forbidden: string[],
  attempt: number,
  violationSummary: string[]
): string {
  const allowed = curriculum.allowedTerms.join(', ') || '(see lesson)'
  const forbiddenLine =
    forbidden.length > 0
      ? `FORBIDDEN (do not use): ${forbidden.join(', ')}`
      : 'FORBIDDEN: any term not in the allowed list'
  return [
    `_Curriculum constraint (attempt ${attempt + 1})_`,
    '',
    `ALLOWED ONLY: ${allowed}`,
    forbiddenLine,
    violationSummary.length > 0
      ? `Previous violations: ${violationSummary.join('; ')}`
      : '',
    'Use definition-only prompts. No comparisons. No extra vocabulary.',
  ]
    .filter(Boolean)
    .join('\n')
}

function buildDefinitionOnlySectionBody(
  sectionTitle: string,
  curriculum: CurriculumModel,
  termIndex: number
): string {
  const terms = curriculum.allowedTerms
  const label = sectionTitle.trim() || 'Practice'
  if (terms.length === 0) {
    return [
      `## ${label}`,
      '',
      'Summarize the main idea from the lesson explanation in your own words.',
    ].join('\n')
  }
  const term = terms[termIndex % terms.length]
  return [
    `## ${label}`,
    '',
    `Definition check — **${term}**`,
    '',
    `Explain **${term}** in your own words using only the lesson text.`,
    'Use a single short paragraph. Stay on this term only.',
  ].join('\n')
}

export type SafeFallbackPracticeResult = {
  type: 'safe_fallback'
  message: string
  sections: LessonSection[]
}

/**
 * Guaranteed-valid practice sections (definition-only, allowed terms only).
 */
export function buildSafeFallbackPracticeSections(
  rawSections: LessonSection[],
  curriculum: CurriculumModel
): SafeFallbackPracticeResult {
  const message = 'Practice simplified due to concept mismatch'
  const terms = curriculum.allowedTerms

  const sections = rawSections.map((section, idx) => {
    const content =
      terms.length > 0
        ? buildDefinitionOnlySectionBody(section.title, curriculum, idx)
        : [
            `## ${section.title || 'Practice'}`,
            '',
            message,
            '',
            'Summarize the lesson explanation in your own words.',
          ].join('\n')

    const wrapped = `_Practice simplified due to concept mismatch._\n\n${content}`
    const enforced = enforceGuidedSectionConcepts(
      wrapped,
      curriculum.allowedTerms,
      section.title
    )
    return {
      ...section,
      content: enforced.content,
    }
  })

  return { type: 'safe_fallback', message, sections }
}

export type PracticeSanitizeLevel = 'standard' | 'strict' | 'definition_only'

/**
 * Process DB practice/quiz sections with escalating strictness between retries.
 */
export function processPracticeSectionsForPlan(
  rawSections: LessonSection[],
  curriculum: CurriculumModel,
  level: PracticeSanitizeLevel,
  feedback?: GuidedPlanValidationDetail
): LessonSection[] {
  const forbidden = feedback?.allForbidden ?? []

  return rawSections.map((section, idx) => {
    let content = section.content

    if (level === 'standard') {
      const enforced = enforceGuidedSectionCurriculum(
        content,
        curriculum,
        section.title
      )
      content = enforced.content
    } else if (level === 'strict') {
      const preamble = buildStrictConstraintPreamble(
        curriculum,
        forbidden,
        1,
        Object.entries(feedback?.violationsBySectionId ?? {}).flatMap(
          ([id, v]) => v.map((term) => `${id}:${term}`)
        )
      )
      content = stripLinesContainingForbiddenTerms(content, forbidden)
      const enforced = enforceGuidedSectionCurriculum(
        content,
        curriculum,
        section.title
      )
      content = [preamble, '', enforced.content].join('\n')
      content = stripLinesContainingForbiddenTerms(content, forbidden)
      const reEnforced = enforceGuidedSectionConcepts(
        content,
        curriculum.allowedTerms,
        section.title
      )
      content = reEnforced.content
    } else {
      content = buildDefinitionOnlySectionBody(
        section.title,
        curriculum,
        idx
      )
      content = `_Practice simplified due to concept mismatch._\n\n${content}`
    }

    return { ...section, content }
  })
}

export function formatCurriculumDepthForPrompt(
  curriculum: CurriculumModel
): string {
  const header = [
    `LESSON DIFFICULTY CAP: ${curriculum.lessonDifficulty}`,
    `EFFECTIVE QUESTION DEPTH = min(concept depth, lesson cap). Global cap: ${curriculum.effectiveDepthCap}.`,
    curriculum.lessonDifficulty === 'basic'
      ? 'NEVER ask edge-case, nested-loop, or intermediate-combo questions in this basic lesson.'
      : '',
  ].filter(Boolean)

  if (curriculum.concepts.length === 0) {
    return [
      ...header,
      'CONCEPT DEPTH MAP: (none indexed — keep questions at or below lesson cap.)',
    ].join('\n')
  }

  const lines = curriculum.concepts.map((c) => {
    const taught = c.depth
    const effective = curriculum.effectiveDepthByTerm[c.term] ?? taught
    const rules =
      effective === 'basic'
        ? 'definition + simple usage only; no edge cases'
        : effective === 'intermediate'
          ? 'loops/conditions OK; no edge cases'
          : 'edge cases allowed'
    const taughtNote =
      taught !== effective ? ` [taught ${taught}, capped to ${effective}]` : ''
    return `- ${c.term}: ${effective} (${rules})${taughtNote}`
  })
  return [
    ...header,
    'CONCEPT DEPTH MAP (do not exceed effective depth in questions or hints):',
    ...lines,
  ].join('\n')
}
