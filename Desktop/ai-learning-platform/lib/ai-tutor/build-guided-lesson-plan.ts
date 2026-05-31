import {
  aggregateLessonSectionsForPrompt,
  getGuidedPracticeSections,
  sectionHasBody,
} from '@/lib/lesson-sections'
import { prepareLessonSections } from '@/lib/lesson-structure'
import { refineGuidedPracticeSections } from '@/lib/guided-practice-quality'
import {
  processPracticeSectionsForPlan,
  scanLessonConceptCoverage,
  type CurriculumModel,
} from '@/lib/lesson-concepts'
import {
  parseStructuredPracticeQuizQuestion,
  serializeStructuredPracticeQuestion,
} from '@/lib/lesson-sections'
import type { LessonDifficulty, LessonSection, LessonSectionType } from '@/lib/types'
import type { TutorLessonPlan, TutorLessonPlanStep } from '@/lib/ai-tutor/types'

export type GuidedPracticeGenerationMode = 'curriculum' | 'safe_fallback'

export type BuildGuidedLessonPlanInput = {
  lessonId: string
  lessonTitle: string
  moduleTitle: string
  courseTitle: string
  sections: LessonSection[]
  lessonDifficulty?: LessonDifficulty | null
  legacyContent?: string | null
}

export type GuidedLessonPlanResult = {
  plan: TutorLessonPlan
  practiceSections: LessonSection[]
  hasContent: boolean
  allowedConcepts: string[]
  curriculum: CurriculumModel
  practiceGenerationMode: GuidedPracticeGenerationMode
  practiceFallbackMessage?: string
}

function buildDefaultGuidedSections(input: BuildGuidedLessonPlanInput): LessonSection[] {
  const practiceBody = serializeStructuredPracticeQuestion({
    question:
      'Easy — What does the main idea of this lesson do? Explain using only the explanation section.',
    expectedAnswers: ['Core idea from the lesson explanation'],
    hints: ['Think about the explanation section.', 'Focus on one concept only.'],
    difficulty: 'basic',
    focusConcept: 'main lesson idea',
    questionType: 'what_does_this_do',
    explanationRef: 'See the explanation section in this lesson.',
  })

  return [
    {
      id: `${input.lessonId}-fallback-practice`,
      lesson_id: input.lessonId,
      type: 'practice',
      title: 'Easy: what does this do?',
      content: practiceBody,
      order: Number.MAX_SAFE_INTEGER,
    },
  ]
}

function mapSectionTypeToMode(type: LessonSectionType): TutorLessonPlanStep['mode'] {
  if (type === 'quiz') return 'quiz'
  if (type === 'practice') return 'practice'
  return 'practice'
}

function buildStepFromSection(
  section: LessonSection,
  stepNumber: number,
  lessonTitle: string,
  curriculum: CurriculumModel
): TutorLessonPlanStep {
  const title = section.title.trim() || (section.type === 'quiz' ? 'Quiz' : 'Practice')
  const bodyMarkdown = section.content.trim()
  const structured = parseStructuredPracticeQuizQuestion(bodyMarkdown)
  const focusConcept = structured?.focusConcept?.trim()

  const depthNote =
    curriculum.effectiveDepthCap === 'basic'
      ? 'One concept only—use the explanation section, no edge cases.'
      : curriculum.effectiveDepthCap === 'intermediate'
        ? 'One concept only—loops and conditions OK, no edge cases.'
        : 'One concept only—match the step difficulty to the lesson depth map.'

  const conceptLine = focusConcept
    ? `Focus on **${focusConcept}** only.`
    : 'Focus on one lesson concept only.'

  const refLine = structured?.explanationRef
    ? `Ground your answer in: "${structured.explanationRef.slice(0, 120)}${structured.explanationRef.length > 120 ? '…' : ''}"`
    : 'Ground your answer in the lesson explanation.'

  const objective =
    section.type === 'quiz'
      ? `Quiz for "${lessonTitle}": ${conceptLine} ${refLine} ${depthNote}`
      : `Practice for "${lessonTitle}": ${conceptLine} ${refLine} ${depthNote}`

  const expectedOutcome =
    section.type === 'quiz'
      ? `Learner shows mastery of ${focusConcept ?? 'the target concept'} at this step's difficulty—no extra topics.`
      : `Learner demonstrates ${focusConcept ?? 'the target concept'} using only material taught in this lesson.`

  return {
    stepNumber,
    title,
    bodyMarkdown,
    mode: mapSectionTypeToMode(section.type),
    objective,
    expectedOutcome,
    sectionId: section.id,
    sectionType: section.type === 'quiz' ? 'quiz' : 'practice',
    keyConcepts: focusConcept ? [focusConcept] : undefined,
    estimatedDifficulty: structured?.difficulty ?? 'basic',
  }
}

function resolveStablePracticeSections(
  rawSections: LessonSection[],
  curriculum: CurriculumModel
): {
  sections: LessonSection[]
  mode: GuidedPracticeGenerationMode
  fallbackMessage?: string
} {
  const practiceSections = processPracticeSectionsForPlan(
    rawSections,
    curriculum,
    'standard'
  ).filter(sectionHasBody)

  if (practiceSections.length > 0) {
    return {
      sections: practiceSections,
      mode: 'curriculum',
    }
  }

  return {
    sections: [],
    mode: 'safe_fallback',
    fallbackMessage: 'No guided sections available after processing; using fallback question.',
  }
}

export function buildGuidedLessonPlan(
  input: BuildGuidedLessonPlanInput
): GuidedLessonPlanResult {
  const prepared = prepareLessonSections(
    input.sections,
    {
      lessonId: input.lessonId,
      lessonTitle: input.lessonTitle,
      moduleTitle: input.moduleTitle,
      legacyContent: input.legacyContent,
    },
    { lessonDifficulty: input.lessonDifficulty }
  )
  if (!prepared.validation.ok) {
    console.warn('[guided-plan] lesson concept alignment warnings', {
      lessonId: input.lessonId,
      warnings: prepared.validation.warnings,
    })
  }
  const standardSections = prepared.sections

  const conceptScan = scanLessonConceptCoverage(
    standardSections,
    input.lessonDifficulty
  )
  console.log('[guided-plan] taught concept catalog', {
    lessonId: input.lessonId,
    taughtCount: conceptScan.catalog.taughtTerms.length,
    keyTerms: conceptScan.catalog.keyTermTitles,
    programmingTerms: conceptScan.catalog.programmingTerms.slice(0, 16),
  })
  if (!conceptScan.ok) {
    console.warn('[guided-plan] concept coverage gaps remain after repair', {
      lessonId: input.lessonId,
      forbiddenBySectionId: conceptScan.forbiddenBySectionId,
    })
  }

  const curriculum = conceptScan.catalog.curriculum
  const allowedConcepts = curriculum.allowedTerms

  console.log('[guided-plan] build start', {
    lessonId: input.lessonId,
    allowedConcepts,
    lessonDifficulty: curriculum.lessonDifficulty,
    effectiveDepthCap: curriculum.effectiveDepthCap,
  })

  const dbGuidedSections = getGuidedPracticeSections(standardSections).filter(
    sectionHasBody
  )
  console.log('[guided-practice] sections loaded:', dbGuidedSections.length)
  const practiceSectionsRaw =
    dbGuidedSections.length > 0 ? dbGuidedSections : buildDefaultGuidedSections(input)

  if (dbGuidedSections.length === 0) {
    console.warn('[guided-plan] no practice/quiz in DB; using static fallback guided sections', {
      lessonId: input.lessonId,
    })
  }

  const {
    sections: practiceSections,
    mode: practiceGenerationMode,
    fallbackMessage: practiceFallbackMessage,
  } = resolveStablePracticeSections(practiceSectionsRaw, curriculum)

  const guaranteedPracticeSections =
    practiceSections.length > 0 ? practiceSections : buildDefaultGuidedSections(input)

  const refinedPracticeSections = refineGuidedPracticeSections(
    guaranteedPracticeSections,
    standardSections,
    conceptScan.catalog,
    {
      lessonId: input.lessonId,
      lessonTitle: input.lessonTitle,
      lessonDifficulty: curriculum.lessonDifficulty,
    }
  )

  console.log('[guided-plan] progressive practice steps', {
    lessonId: input.lessonId,
    stepCount: refinedPracticeSections.length,
    tiers: refinedPracticeSections.map((s) => s.title),
  })

  const steps: TutorLessonPlanStep[] = refinedPracticeSections.map((section, index) =>
    buildStepFromSection(section, index + 1, input.lessonTitle, curriculum)
  )

  const plan: TutorLessonPlan = {
    lessonId: input.lessonId,
    lessonTitle: input.lessonTitle,
    moduleTitle: input.moduleTitle,
    courseTitle: input.courseTitle,
    lessonContentExcerpt: aggregateLessonSectionsForPrompt(standardSections),
    allowedConcepts,
    conceptDepths: curriculum.depthByTerm,
    effectiveConceptDepths: curriculum.effectiveDepthByTerm,
    lessonMaxDepth: curriculum.lessonMaxDepth,
    lessonDifficulty: curriculum.lessonDifficulty,
    effectiveDepthCap: curriculum.effectiveDepthCap,
    practiceGenerationMode,
    practiceFallbackMessage,
    forbiddenConceptsLog:
      practiceGenerationMode === 'safe_fallback'
        ? curriculum.allowedTerms
        : undefined,
    steps,
  }

  return {
    plan,
    practiceSections: refinedPracticeSections,
    hasContent: steps.length > 0,
    allowedConcepts,
    curriculum,
    practiceGenerationMode,
    practiceFallbackMessage,
  }
}

/** @deprecated Use buildGuidedLessonPlan with sections */
export function buildDefaultTutorLessonPlan(
  ctx: BuildGuidedLessonPlanInput
): TutorLessonPlan {
  return buildGuidedLessonPlan(ctx).plan
}
