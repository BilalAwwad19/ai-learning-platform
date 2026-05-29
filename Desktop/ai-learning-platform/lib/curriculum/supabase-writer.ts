import type { SupabaseClient } from '@supabase/supabase-js'

import type { KeyTermStructuredContent } from '@/lib/key-term-content'
import type {
  CurriculumWriteResult,
  GeneratedLesson,
  LessonSectionInsert,
} from '@/lib/curriculum/types'

function keyTermToContent(kt: {
  term: string
  definition: string
  basic_usage: string
  example: string
  depth: string
}): string {
  const payload: KeyTermStructuredContent = {
    definition: kt.definition,
    basic_usage: kt.basic_usage,
    examples: kt.example,
    depth: kt.depth as KeyTermStructuredContent['depth'],
  }
  return JSON.stringify(payload)
}

export function lessonToSectionRows(
  lesson: GeneratedLesson,
  lessonId: string
): LessonSectionInsert[] {
  const rows: LessonSectionInsert[] = []
  let order = 0

  rows.push({
    lesson_id: lessonId,
    type: 'objective',
    title: 'Learning objective',
    content: lesson.objective.trim(),
    order: order++,
  })

  rows.push({
    lesson_id: lessonId,
    type: 'explanation',
    title: lesson.title || 'Explanation',
    content: lesson.explanation.trim(),
    order: order++,
  })

  for (let i = 0; i < lesson.examples.length; i++) {
    const ex = lesson.examples[i].trim()
    if (!ex) continue
    rows.push({
      lesson_id: lessonId,
      type: 'example',
      title: lesson.examples.length > 1 ? `Example ${i + 1}` : 'Example',
      content: ex,
      order: order++,
    })
  }

  for (const kt of lesson.keyTerms) {
    rows.push({
      lesson_id: lessonId,
      type: 'key_term',
      title: kt.term,
      content: keyTermToContent(kt),
      order: order++,
    })
  }

  if (lesson.practiceMarkdown.trim()) {
    rows.push({
      lesson_id: lessonId,
      type: 'practice',
      title: 'Guided practice',
      content: lesson.practiceMarkdown.trim(),
      order: order++,
    })
  }

  if (lesson.quizMarkdown.trim()) {
    rows.push({
      lesson_id: lessonId,
      type: 'quiz',
      title: 'Check your understanding',
      content: lesson.quizMarkdown.trim(),
      order: order++,
    })
  }

  rows.push({
    lesson_id: lessonId,
    type: 'summary',
    title: 'Summary',
    content: lesson.summary.trim(),
    order: order++,
  })

  return rows
}

/**
 * Deletes existing sections then inserts validated rows (sequential best-effort).
 */
export async function writeLessonToSupabase(
  supabase: SupabaseClient,
  lesson: GeneratedLesson,
  lessonId: string
): Promise<CurriculumWriteResult> {
  const { count: deleteCount, error: deleteError } = await supabase
    .from('lesson_sections')
    .delete({ count: 'exact' })
    .eq('lesson_id', lessonId)

  if (deleteError) {
    throw new Error(
      `[curriculum-writer] failed to delete existing sections: ${deleteError.message}`
    )
  }

  const rows = lessonToSectionRows(lesson, lessonId)

  for (const row of rows) {
    const { error: insertError } = await supabase.from('lesson_sections').insert({
      lesson_id: row.lesson_id,
      type: row.type,
      title: row.title,
      content: row.content,
      order: row.order,
    })

    if (insertError) {
      throw new Error(
        `[curriculum-writer] insert failed (${row.type} order ${row.order}): ${insertError.message}`
      )
    }
  }

  return {
    lessonId,
    sectionsWritten: rows.length,
    deletedPrevious: deleteCount ?? 0,
  }
}
