/**
 * Guided practice quality: single-concept questions, easy→hard progression, typed variations.
 */
import {
  extractTaughtConceptCatalog,
  findForbiddenConceptsInGuidedText,
  normalizeConceptToken,
  type TaughtConceptCatalog,
} from '@/lib/lesson-concepts'
import {
  getGuidedPracticeSections,
  parseStructuredPracticeQuizQuestion,
  sectionHasBody,
  serializeStructuredPracticeQuestion,
  type GuidedQuestionType,
  type StructuredPracticeQuizQuestion,
} from '@/lib/lesson-sections'
import type { LessonDifficulty, LessonSection } from '@/lib/types'

export type GuidedPracticeTier = 'easy' | 'medium' | 'hard'

const VARIATION_CYCLE: GuidedQuestionType[] = [
  'what_does_this_do',
  'fill_missing_part',
  'predict_output',
  'fix_the_code',
]

const TIER_LABELS: Record<GuidedPracticeTier, string> = {
  easy: 'Easy',
  medium: 'Medium',
  hard: 'Hard',
}

function tierToDifficulty(tier: GuidedPracticeTier): LessonDifficulty {
  if (tier === 'hard') return 'advanced'
  if (tier === 'medium') return 'intermediate'
  return 'basic'
}

function maxTierForLesson(lessonDifficulty: LessonDifficulty): GuidedPracticeTier {
  if (lessonDifficulty === 'advanced') return 'hard'
  if (lessonDifficulty === 'intermediate') return 'medium'
  return 'easy'
}

function tierOrder(tier: GuidedPracticeTier): number {
  if (tier === 'hard') return 2
  if (tier === 'medium') return 1
  return 0
}

function tierForStepIndex(
  index: number,
  total: number,
  lessonDifficulty: LessonDifficulty
): GuidedPracticeTier {
  const cap = maxTierForLesson(lessonDifficulty)
  const ratio = total <= 1 ? 0 : index / (total - 1)
  let tier: GuidedPracticeTier = 'easy'
  if (ratio >= 0.66) tier = 'hard'
  else if (ratio >= 0.33) tier = 'medium'
  if (tierOrder(tier) > tierOrder(cap)) tier = cap
  return tier
}

function pickFocusConcepts(catalog: TaughtConceptCatalog): string[] {
  const ordered: string[] = []
  const seen = new Set<string>()

  const add = (raw: string) => {
    const token = normalizeConceptToken(raw)
    if (!token || seen.has(token)) return
    seen.add(token)
    ordered.push(raw.trim())
  }

  for (const title of catalog.keyTermTitles) add(title)
  for (const term of catalog.programmingTerms) add(term)
  for (const term of catalog.vocabularyTerms.slice(0, 8)) add(term)

  if (ordered.length === 0) {
    add('the main lesson idea')
  }

  return ordered.slice(0, 6)
}

function getExplanationText(sections: LessonSection[]): string {
  const explanation = sections.find((s) => s.type === 'explanation' && sectionHasBody(s))
  if (!explanation) return ''
  return `${explanation.title}\n${explanation.content}`.trim()
}

function getExampleText(sections: LessonSection[]): string {
  const example = sections.find((s) => s.type === 'example' && sectionHasBody(s))
  if (!example) return ''
  return `${example.title}\n${example.content}`.trim()
}

function extractCodeSample(exampleText: string, focusConcept: string): string | null {
  const fenced = exampleText.match(/```[\w]*\n([\s\S]*?)```/)
  if (fenced?.[1]?.trim()) {
    const lines = fenced[1].trim().split('\n').filter((l) => l.trim())
    return lines.slice(0, 4).join('\n')
  }

  const concept = focusConcept.toLowerCase()
  const codeLike = exampleText
    .split('\n')
    .map((line) => line.trim())
    .filter(
      (line) =>
        line.length > 0 &&
        (/^(for|while|if|def|print|x\s*=)/i.test(line) || line.includes(':'))
    )
  if (codeLike.length > 0) {
    const match = codeLike.find((line) => line.toLowerCase().includes(concept))
    return (match ?? codeLike[0]).slice(0, 120)
  }

  return null
}

function explanationSnippet(explanation: string, focusConcept: string): string {
  const compact = explanation.replace(/\s+/g, ' ').trim()
  if (!compact) return 'See the explanation section in this lesson.'
  const lower = compact.toLowerCase()
  const term = focusConcept.toLowerCase()
  const idx = lower.indexOf(term.split(' ')[0] ?? term)
  if (idx >= 0) {
    return compact.slice(Math.max(0, idx - 40), idx + 140).trim()
  }
  return compact.slice(0, 180).trim()
}

function countConceptsInText(text: string, concepts: string[]): number {
  const lower = text.toLowerCase()
  let count = 0
  for (const concept of concepts) {
    const token = normalizeConceptToken(concept)
    if (!token) continue
    if (lower.includes(token)) count++
  }
  return count
}

export function isMultiConceptQuestion(
  question: string,
  catalog: TaughtConceptCatalog
): boolean {
  const concepts = pickFocusConcepts(catalog)
  return countConceptsInText(question, concepts) > 1
}

function variationForStep(
  index: number,
  tier: GuidedPracticeTier,
  hasCode: boolean
): GuidedQuestionType {
  const base = VARIATION_CYCLE[index % VARIATION_CYCLE.length]
  if (!hasCode && (base === 'predict_output' || base === 'fix_the_code')) {
    return index % 2 === 0 ? 'what_does_this_do' : 'fill_missing_part'
  }
  if (tier === 'easy' && (base === 'fix_the_code' || base === 'predict_output')) {
    return 'what_does_this_do'
  }
  return base
}

function buildQuestionPayload(args: {
  variation: GuidedQuestionType
  focusConcept: string
  tier: GuidedPracticeTier
  sectionType: 'practice' | 'quiz'
  explanation: string
  exampleText: string
  lessonTitle: string
}): StructuredPracticeQuizQuestion {
  const ref = explanationSnippet(args.explanation, args.focusConcept)
  const code = extractCodeSample(args.exampleText, args.focusConcept)
  const term = args.focusConcept
  const difficulty = tierToDifficulty(args.tier)

  let question = ''

  switch (args.variation) {
    case 'what_does_this_do':
      question = `What does **${term}** do in this lesson? Explain using only the explanation section.`
      break
    case 'fill_missing_part':
      question = code
        ? `Fill in the missing part related to **${term}** in this lesson example:\n\`\`\`\n${code.replace(/\S+$/, '___')}\n\`\`\``
        : `Complete the idea: "**${term}** means …" using only the lesson explanation.`
      break
    case 'predict_output':
      question = code
        ? `Based on the lesson explanation, predict the output of:\n\`\`\`\n${code}\n\`\`\`\nFocus only on **${term}**.`
        : `Based on the explanation, what happens when you apply **${term}** in a simple case from this lesson?`
      break
    case 'fix_the_code':
      question = code
        ? `Fix the mistake related to **${term}** in:\n\`\`\`\n${code.replace(/=$/, '==')}\n\`\`\`\nUse only what this lesson taught.`
        : `Describe one common mistake with **${term}** and how the lesson says to correct it.`
      break
  }

  if (args.sectionType === 'quiz') {
    question = `Quick check (${TIER_LABELS[args.tier]}): ${question}`
  } else {
    question = `${TIER_LABELS[args.tier]} — ${question}`
  }

  return {
    question,
    expectedAnswers: [ref],
    hints: [
      `Re-read the explanation: "${ref.slice(0, 100)}${ref.length > 100 ? '…' : ''}"`,
      `Answer about **${term}** only — no extra topics.`,
    ],
    difficulty,
    focusConcept: term,
    questionType: args.variation,
    explanationRef: ref,
  }
}

function isLowQualityGuidedContent(
  content: string,
  catalog: TaughtConceptCatalog
): boolean {
  const parsed = parseStructuredPracticeQuizQuestion(content)
  if (!parsed?.question.trim()) return true
  if (isMultiConceptQuestion(parsed.question, catalog)) return true
  if (findForbiddenConceptsInGuidedText(parsed.question, catalog).length > 0) {
    return true
  }
  if (!parsed.focusConcept) return true
  return false
}

function buildSingleConceptSection(args: {
  lessonId: string
  sectionType: 'practice' | 'quiz'
  order: number
  stepIndex: number
  totalSteps: number
  focusConcept: string
  catalog: TaughtConceptCatalog
  allSections: LessonSection[]
  lessonTitle: string
  lessonDifficulty: LessonDifficulty
}): LessonSection {
  const explanation = getExplanationText(args.allSections)
  const exampleText = getExampleText(args.allSections)
  const tier = tierForStepIndex(
    args.stepIndex,
    args.totalSteps,
    args.lessonDifficulty
  )
  const hasCode = Boolean(extractCodeSample(exampleText, args.focusConcept))
  const variation = variationForStep(args.stepIndex, tier, hasCode)

  const payload = buildQuestionPayload({
    variation,
    focusConcept: args.focusConcept,
    tier,
    sectionType: args.sectionType,
    explanation,
    exampleText,
    lessonTitle: args.lessonTitle,
  })

  const typeLabel =
    args.sectionType === 'quiz'
      ? 'Quiz'
      : VARIATION_CYCLE.includes(variation)
        ? variation.replace(/_/g, ' ')
        : 'Practice'

  return {
    id: `${args.lessonId}-guided-${args.sectionType}-${args.stepIndex + 1}`,
    lesson_id: args.lessonId,
    type: args.sectionType,
    title: `${TIER_LABELS[tier]}: ${typeLabel} — ${args.focusConcept}`,
    content: serializeStructuredPracticeQuestion(payload),
    order: args.order,
  }
}

/**
 * Builds progressive guided practice (easy → harder), one concept per step.
 */
export function buildProgressiveGuidedPracticeSections(
  allSections: LessonSection[],
  catalog: TaughtConceptCatalog,
  args: {
    lessonId: string
    lessonTitle: string
    lessonDifficulty?: LessonDifficulty
  }
): LessonSection[] {
  const lessonDifficulty = args.lessonDifficulty ?? catalog.curriculum.lessonDifficulty
  const concepts = pickFocusConcepts(catalog)
  const practiceCount = Math.min(
    5,
    Math.max(3, concepts.length >= 2 ? concepts.length - 1 : 3)
  )
  const totalSteps = practiceCount + 1
  const out: LessonSection[] = []
  let order = 50

  for (let i = 0; i < practiceCount; i++) {
    const focusConcept = concepts[i % concepts.length]
    out.push(
      buildSingleConceptSection({
        lessonId: args.lessonId,
        sectionType: 'practice',
        order: order++,
        stepIndex: i,
        totalSteps,
        focusConcept,
        catalog,
        allSections,
        lessonTitle: args.lessonTitle,
        lessonDifficulty,
      })
    )
  }

  const quizConcept = concepts[Math.min(concepts.length - 1, practiceCount)]
  out.push(
    buildSingleConceptSection({
      lessonId: args.lessonId,
      sectionType: 'quiz',
      order: order++,
      stepIndex: practiceCount,
      totalSteps,
      focusConcept: quizConcept,
      catalog,
      allSections,
      lessonTitle: args.lessonTitle,
      lessonDifficulty,
    })
  )

  return out
}

/**
 * Replaces low-quality or multi-concept guided sections with progressive single-concept steps.
 */
export function refineGuidedPracticeSections(
  guidedSections: LessonSection[],
  allSections: LessonSection[],
  catalog: TaughtConceptCatalog,
  args: {
    lessonId: string
    lessonTitle: string
    lessonDifficulty?: LessonDifficulty
  }
): LessonSection[] {
  const needsReplace =
    guidedSections.length === 0 ||
    guidedSections.some((section) =>
      isLowQualityGuidedContent(section.content, catalog)
    )

  if (!needsReplace && guidedSections.length > 0) {
    const lessonDifficulty =
      args.lessonDifficulty ?? catalog.curriculum.lessonDifficulty
    return guidedSections.map((section, index) => {
      const parsed = parseStructuredPracticeQuizQuestion(section.content)
      if (!parsed) return section
      if (parsed.focusConcept && parsed.questionType && parsed.explanationRef) {
        return section
      }
      const concepts = pickFocusConcepts(catalog)
      const focusConcept = parsed.focusConcept ?? concepts[index % concepts.length] ?? concepts[0]
      const tier = tierForStepIndex(index, guidedSections.length, lessonDifficulty)
      const meta = buildQuestionPayload({
        variation:
          parsed.questionType ??
          variationForStep(index, tier, Boolean(getExampleText(allSections))),
        focusConcept,
        tier,
        sectionType: section.type === 'quiz' ? 'quiz' : 'practice',
        explanation: getExplanationText(allSections),
        exampleText: getExampleText(allSections),
        lessonTitle: args.lessonTitle,
      })
      return {
        ...section,
        content: serializeStructuredPracticeQuestion({
          ...parsed,
          focusConcept: parsed.focusConcept ?? meta.focusConcept,
          questionType: parsed.questionType ?? meta.questionType,
          explanationRef: parsed.explanationRef ?? meta.explanationRef,
        }),
      }
    })
  }

  return buildProgressiveGuidedPracticeSections(allSections, catalog, args)
}

export function refineLessonGuidedPractice(
  sections: LessonSection[],
  lessonDifficultyInput?: unknown
): LessonSection[] {
  const catalog = extractTaughtConceptCatalog(sections, lessonDifficultyInput)
  const lessonId = sections[0]?.lesson_id ?? 'lesson'
  const guided = getGuidedPracticeSections(sections).filter(sectionHasBody)
  const nonGuided = sections.filter(
    (s) => s.type !== 'practice' && s.type !== 'quiz'
  )
  const refined = refineGuidedPracticeSections(
    guided,
    sections,
    catalog,
    {
      lessonId,
      lessonTitle: 'this lesson',
      lessonDifficulty: catalog.curriculum.lessonDifficulty,
    }
  )
  return [...nonGuided, ...refined].sort((a, b) => {
    const ao = typeof a.order === 'number' ? a.order : 0
    const bo = typeof b.order === 'number' ? b.order : 0
    return ao - bo
  })
}

export function guidedQuestionTypeLabel(type?: GuidedQuestionType): string {
  switch (type) {
    case 'what_does_this_do':
      return 'What does this do?'
    case 'predict_output':
      return 'Predict output'
    case 'fix_the_code':
      return 'Fix the code'
    case 'fill_missing_part':
      return 'Fill missing part'
    default:
      return 'Practice'
  }
}
