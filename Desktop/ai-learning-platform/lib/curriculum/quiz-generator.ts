import { normalizeTerm, textMentionsTerm } from '@/lib/curriculum/concept-detector'
import type {
  CurriculumSegment,
  ExtractedKeyTerm,
  QuizQuestion,
} from '@/lib/curriculum/types'

function buildQuestionForTerm(
  kt: ExtractedKeyTerm,
  segment: CurriculumSegment
): QuizQuestion | null {
  if (!textMentionsTerm(segment.explanation, kt.term)) {
    return null
  }

  const depth = kt.depth
  let question: string

  if (depth === 'basic') {
    question = `What is \`${kt.term}\` in this lesson? Explain using the lesson definition only.`
  } else if (depth === 'intermediate') {
    question = `How does \`${kt.term}\` behave in a loop in this lesson? Refer only to the lesson examples.`
  } else {
    question = `Describe one edge case for \`${kt.term}\` that the lesson material covers.`
  }

  const answer = [
    kt.definition,
    kt.example ? `\n\nExample from lesson:\n${kt.example}` : '',
  ]
    .join('')
    .trim()

  return {
    question,
    answer,
    concept: normalizeTerm(kt.term),
  }
}

/**
 * Quiz questions — one per key term; skips terms not taught in explanation.
 */
export function generateQuiz(
  segment: CurriculumSegment,
  keyTerms: ExtractedKeyTerm[]
): QuizQuestion[] {
  const questions: QuizQuestion[] = []

  for (const kt of keyTerms) {
    const q = buildQuestionForTerm(kt, segment)
    if (q) questions.push(q)
  }

  return questions.slice(0, Math.min(8, questions.length))
}

export function quizQuestionsToMarkdown(questions: QuizQuestion[]): string {
  if (questions.length === 0) {
    return 'No quiz questions generated — key terms must appear in the explanation.'
  }

  return questions
    .map((q, i) => {
      return [
        `### Question ${i + 1}`,
        '',
        q.question,
        '',
        `**Answer:** ${q.answer}`,
        '',
        `**Concept:** ${q.concept}`,
      ].join('\n')
    })
    .join('\n\n')
}
