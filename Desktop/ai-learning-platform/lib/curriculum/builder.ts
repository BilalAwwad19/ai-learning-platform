import { extractKeyTermsFromSegment } from '@/lib/curriculum/key-term-extractor'
import { parseBook } from '@/lib/curriculum/parser'
import {
  generatePractice,
  practiceExercisesToMarkdown,
} from '@/lib/curriculum/practice-generator'
import {
  generateQuiz,
  quizQuestionsToMarkdown,
} from '@/lib/curriculum/quiz-generator'
import {
  mergeSegments,
  segmentIntoCurriculum,
} from '@/lib/curriculum/segmenter'
import {
  CurriculumValidationError,
  validateLesson,
} from '@/lib/curriculum/validator'
import type { GeneratedLesson, ValidationResult } from '@/lib/curriculum/types'

function buildSummary(segment: { title: string; keyTerms: { term: string }[] }): string {
  const terms = segment.keyTerms.map((k) => k.term).join(', ')
  return [
    `In this lesson you learned about **${segment.title}**.`,
    terms
      ? `Key ideas: ${terms}. Review the key terms and examples before guided practice.`
      : 'Review the explanation and examples before guided practice.',
  ].join(' ')
}

/**
 * Full deterministic pipeline: parse → segment → key terms → practice → quiz → validate.
 * Throws CurriculumValidationError if validation fails (no partial output).
 */
export function generateLessonFromBook(rawText: string): GeneratedLesson {
  const parsed = parseBook(rawText)
  const segments = segmentIntoCurriculum(parsed)
  const segment = mergeSegments(segments)

  const keyTerms = extractKeyTermsFromSegment(segment)
  const practiceExercises = generatePractice(segment, keyTerms)
  const practiceMarkdown = practiceExercisesToMarkdown(practiceExercises)
  const quizQuestions = generateQuiz(segment, keyTerms)
  const quizMarkdown = quizQuestionsToMarkdown(quizQuestions)

  const lesson: GeneratedLesson = {
    title: segment.title,
    objective: segment.objective,
    explanation: segment.explanation,
    examples: segment.examples,
    keyTerms,
    practiceExercises,
    practiceMarkdown,
    quizQuestions,
    quizMarkdown,
    summary: buildSummary({ title: segment.title, keyTerms }),
  }

  const validation = validateLesson(lesson)
  if (!validation.ok) {
    throw new CurriculumValidationError(validation)
  }

  return lesson
}

/** Run pipeline through validation without throwing (for API reports). */
export function generateLessonFromBookWithReport(rawText: string): {
  lesson: GeneratedLesson | null
  validation: ValidationResult
} {
  try {
    const parsed = parseBook(rawText)
    const segments = segmentIntoCurriculum(parsed)
    const segment = mergeSegments(segments)
    const keyTerms = extractKeyTermsFromSegment(segment)
    const practiceExercises = generatePractice(segment, keyTerms)
    const quizQuestions = generateQuiz(segment, keyTerms)

    const lesson: GeneratedLesson = {
      title: segment.title,
      objective: segment.objective,
      explanation: segment.explanation,
      examples: segment.examples,
      keyTerms,
      practiceExercises,
      practiceMarkdown: practiceExercisesToMarkdown(practiceExercises),
      quizQuestions,
      quizMarkdown: quizQuestionsToMarkdown(quizQuestions),
      summary: buildSummary({ title: segment.title, keyTerms }),
    }

    const validation = validateLesson(lesson)
    if (!validation.ok) {
      return { lesson: null, validation }
    }
    return { lesson, validation }
  } catch (e) {
    if (e instanceof CurriculumValidationError) {
      return { lesson: null, validation: e.validation }
    }
    throw e
  }
}
