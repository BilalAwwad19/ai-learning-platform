import { detectConceptCandidates } from '@/lib/curriculum/concept-detector'
import { parseBook } from '@/lib/curriculum/parser'
import type {
  ContentBlock,
  CurriculumSegment,
  ParsedBook,
  ParsedChapter,
} from '@/lib/curriculum/types'

function isExampleBlock(block: ContentBlock): boolean {
  if (block.kind === 'code') return true
  if (block.kind === 'bullet' || block.kind === 'paragraph') {
    return /^\s*example\s*[:—-]/i.test(block.text)
  }
  return false
}

function segmentChapter(chapter: ParsedChapter): CurriculumSegment {
  const blocks = chapter.blocks
  const paragraphs = blocks.filter((b) => b.kind === 'paragraph')
  const exampleBlocks = blocks.filter(isExampleBlock)

  const firstPara = paragraphs[0]?.text?.trim() ?? ''
  const paragraphAtLeast20 = paragraphs
    .map((p) => p.text.trim())
    .find((t) => t.length >= 20)

  const objective =
    firstPara.length >= 40
      ? firstPara
      : (paragraphAtLeast20 ?? (firstPara || chapter.title))

  const examples: string[] = []
  for (const block of exampleBlocks) {
    if (block.kind === 'code') {
      examples.push(block.text.trim())
    } else {
      const cleaned = block.text.replace(/^\s*example\s*[:—-]\s*/i, '').trim()
      if (cleaned) examples.push(cleaned)
    }
  }

  const explanationParts: string[] = []
  let skippedFirst = false
  for (const block of blocks) {
    if (isExampleBlock(block)) continue
    if (block.kind === 'heading') {
      explanationParts.push(`### ${block.text}`)
      continue
    }
    if (block.kind === 'paragraph') {
      if (!skippedFirst && block.text.trim() === objective.trim()) {
        skippedFirst = true
        continue
      }
      explanationParts.push(block.text)
      continue
    }
    if (block.kind === 'bullet') {
      explanationParts.push(block.text)
    }
  }

  const explanation = explanationParts.join('\n\n').trim()
  const teachingCorpus = [explanation, ...examples].join('\n\n')
  const rawConcepts = detectConceptCandidates(teachingCorpus)

  return {
    title: chapter.title,
    objective: objective.trim(),
    explanation: explanation || teachingCorpus.slice(0, 2000),
    examples,
    rawConcepts,
  }
}

/**
 * Converts parsed book chapters into curriculum segments (one per chapter).
 */
export function segmentIntoCurriculum(parsed: ParsedBook): CurriculumSegment[] {
  if (parsed.chapters.length === 0) {
    return [
      {
        title: 'Lesson',
        objective: '',
        explanation: '',
        examples: [],
        rawConcepts: [],
      },
    ]
  }
  return parsed.chapters.map(segmentChapter)
}

/** Merge multiple segments into one lesson unit (single lessonId API). */
export function mergeSegments(segments: CurriculumSegment[]): CurriculumSegment {
  if (segments.length === 1) return segments[0]

  const title = segments[0].title
  const objective = segments[0].objective
  const explanation = segments
    .map((s) => `## ${s.title}\n\n${s.explanation}`)
    .join('\n\n')
    .trim()
  const examples = segments.flatMap((s) => s.examples)
  const rawSet = new Set<string>()
  for (const s of segments) {
    for (const c of s.rawConcepts) rawSet.add(c)
  }
  const teachingCorpus = [explanation, ...examples].join('\n\n')
  const rawConcepts = [
    ...rawSet,
    ...detectConceptCandidates(teachingCorpus).filter((c) => !rawSet.has(c)),
  ]

  return {
    title,
    objective,
    explanation,
    examples,
    rawConcepts,
  }
}

export function segmentFromRawText(text: string): CurriculumSegment {
  const parsed = parseBook(text)
  const segments = segmentIntoCurriculum(parsed)
  return mergeSegments(segments)
}
