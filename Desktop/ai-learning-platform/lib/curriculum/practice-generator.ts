import { findUnknownTermsInText } from '@/lib/curriculum/concept-detector'
import type {
  CurriculumSegment,
  ExtractedKeyTerm,
  PracticeExercise,
} from '@/lib/curriculum/types'

function exerciseUsesOnlyKeyTerms(
  prompt: string,
  keyTerms: ExtractedKeyTerm[]
): boolean {
  const allowed = keyTerms.map((k) => k.term)
  const unknown = findUnknownTermsInText(prompt, allowed)
  return unknown.length === 0
}

/**
 * Generate 1–3 practice exercises using only keyTerms vocabulary.
 */
export function generatePractice(
  segment: CurriculumSegment,
  keyTerms: ExtractedKeyTerm[]
): PracticeExercise[] {
  if (keyTerms.length === 0) {
    return []
  }

  const exercises: PracticeExercise[] = []
  const focus = keyTerms.map((k) => k.term)

  exercises.push({
    prompt: [
      '**Practice 1 — Definitions**',
      '',
      `In your own words, explain each of the following using only what the lesson taught: **${focus.join('**, **')}**.`,
      '',
      'Do not introduce any other programming ideas.',
    ].join('\n'),
    concepts: [...focus],
  })

  if (keyTerms.length >= 1) {
    const kt = keyTerms[0]
    exercises.push({
      prompt: [
        `**Practice 2 — Apply \`${kt.term}\`**`,
        '',
        kt.basic_usage,
        '',
        kt.example
          ? 'Reuse or adapt the lesson example below in your answer.'
          : 'Write a short example consistent with the lesson explanation.',
      ].join('\n'),
      concepts: [kt.term],
    })
  }

  if (keyTerms.length >= 2) {
    const pair = keyTerms.slice(0, 2).map((k) => k.term)
    exercises.push({
      prompt: [
        '**Practice 3 — Compare**',
        '',
        `Compare **${pair.join('** and **')}** using only the definitions and examples from this lesson.`,
      ].join('\n'),
      concepts: pair,
    })
  }

  return exercises
    .slice(0, 3)
    .filter((ex) => exerciseUsesOnlyKeyTerms(ex.prompt, keyTerms))
}

export function practiceExercisesToMarkdown(
  exercises: PracticeExercise[]
): string {
  if (exercises.length === 0) {
    return 'No practice exercises generated — add key terms from the lesson text first.'
  }
  return exercises.map((ex) => ex.prompt).join('\n\n---\n\n')
}
