import {
  findUnknownTermsInText,
  normalizeTerm,
  textMentionsTerm,
} from '@/lib/curriculum/concept-detector'
import type { GeneratedLesson, ValidationResult } from '@/lib/curriculum/types'

/**
 * Strict curriculum validation before any Supabase write.
 */
export function validateLesson(lesson: GeneratedLesson): ValidationResult {
  const errors: string[] = []
  const warnings: string[] = []

  const keyTermSet = new Set(lesson.keyTerms.map((k) => normalizeTerm(k.term)))
  const allowed = [...keyTermSet]

  if (!lesson.objective.trim()) {
    errors.push('Missing objective section content.')
  }

  if (!lesson.explanation.trim()) {
    errors.push('Missing explanation section content.')
  }

  if (lesson.keyTerms.length === 0) {
    errors.push('No key terms extracted — cannot build validated guided practice.')
  }

  for (const kt of lesson.keyTerms) {
    const corpus = `${lesson.explanation}\n${lesson.examples.join('\n')}`
    if (!textMentionsTerm(corpus, kt.term)) {
      errors.push(
        `Orphan key_term "${kt.term}": not found in explanation or examples.`
      )
    }
    if (!kt.definition.trim()) {
      errors.push(`Key term "${kt.term}" has empty definition.`)
    }
  }

  if (lesson.quizQuestions.length > 0 && lesson.keyTerms.length === 0) {
    errors.push('Quiz exists but no key_terms — explanation must define concepts.')
  }

  if (lesson.quizQuestions.length > 0) {
    const explainedConcepts = lesson.keyTerms.filter((kt) =>
      textMentionsTerm(lesson.explanation, kt.term)
    )
    if (explainedConcepts.length === 0) {
      errors.push(
        'Quiz exists but explanation does not contain any key term references.'
      )
    }
  }

  for (const q of lesson.quizQuestions) {
    const concept = normalizeTerm(q.concept)
    if (!keyTermSet.has(concept)) {
      errors.push(
        `Quiz question references unknown concept "${q.concept}" — not in key_terms.`
      )
    }
    const unknownInQuestion = findUnknownTermsInText(q.question, allowed)
    if (unknownInQuestion.length > 0) {
      errors.push(
        `Quiz question mentions untaught concept(s): ${unknownInQuestion.join(', ')}`
      )
    }
    if (!textMentionsTerm(q.question, concept)) {
      warnings.push(
        `Quiz question for concept "${concept}" does not name the concept in the prompt.`
      )
    }
  }

  const practiceText = lesson.practiceMarkdown
  if (lesson.practiceExercises.length > 0 || practiceText.trim()) {
    const unknownInPractice = findUnknownTermsInText(practiceText, allowed)
    if (unknownInPractice.length > 0) {
      errors.push(
        `Practice mentions untaught concept(s): ${unknownInPractice.join(', ')}`
      )
    }
  }

  for (const ex of lesson.practiceExercises) {
    for (const c of ex.concepts) {
      if (!keyTermSet.has(normalizeTerm(c))) {
        errors.push(
          `Practice exercise references concept "${c}" not in key_terms.`
        )
      }
    }
    const unknown = findUnknownTermsInText(ex.prompt, allowed)
    if (unknown.length > 0) {
      errors.push(
        `Practice exercise contains untaught terms: ${unknown.join(', ')}`
      )
    }
  }

  const summaryUnknown = findUnknownTermsInText(lesson.summary, allowed)
  if (summaryUnknown.length > 0) {
    warnings.push(
      `Summary mentions terms not in key_terms: ${summaryUnknown.join(', ')}`
    )
  }

  return {
    ok: errors.length === 0,
    errors,
    warnings,
  }
}

export class CurriculumValidationError extends Error {
  readonly validation: ValidationResult

  constructor(validation: ValidationResult) {
    super(
      `Curriculum validation failed:\n${validation.errors.map((e) => `- ${e}`).join('\n')}`
    )
    this.name = 'CurriculumValidationError'
    this.validation = validation
  }
}
