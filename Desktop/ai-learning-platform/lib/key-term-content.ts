/**
 * Structured key_term payload stored in lesson_sections.content (JSON).
 * Legacy markdown-only key_term rows are still supported.
 */

export type ConceptDepthLevel = 'basic' | 'intermediate' | 'advanced'

/** Global lesson cap — same scale as concept depth. */
export type LessonDifficulty = ConceptDepthLevel

export const CONCEPT_DEPTH_ORDER: Record<ConceptDepthLevel, number> = {
  basic: 0,
  intermediate: 1,
  advanced: 2,
}

export function normalizeLessonDifficulty(value: unknown): LessonDifficulty {
  if (value === 'intermediate' || value === 'advanced') return value
  return 'basic'
}

export function minConceptDepth(
  a: ConceptDepthLevel,
  b: ConceptDepthLevel
): ConceptDepthLevel {
  return CONCEPT_DEPTH_ORDER[a] <= CONCEPT_DEPTH_ORDER[b] ? a : b
}

/** final depth = min(conceptDepth, lessonDifficulty) */
export function effectiveConceptDepth(
  conceptDepth: ConceptDepthLevel,
  lessonDifficulty: LessonDifficulty
): ConceptDepthLevel {
  return minConceptDepth(conceptDepth, lessonDifficulty)
}

export interface KeyTermStructuredContent {
  definition: string
  basic_usage: string
  examples: string
  edge_cases?: string
  /** Optional explicit depth override from curriculum authors */
  depth?: ConceptDepthLevel
}

const KEY_TERM_JSON_MARKER = '"definition"'

export function isKeyTermJsonContent(content: string): boolean {
  const trimmed = content.trim()
  return trimmed.startsWith('{') && trimmed.includes(KEY_TERM_JSON_MARKER)
}

export function parseKeyTermContent(content: string): KeyTermStructuredContent | null {
  const trimmed = content.trim()
  if (!trimmed.startsWith('{')) return null
  try {
    const raw = JSON.parse(trimmed) as Record<string, unknown>
    const definition = String(raw.definition ?? '').trim()
    const basic_usage = String(raw.basic_usage ?? raw.basicUsage ?? '').trim()
    const examples = String(raw.examples ?? '').trim()
    const edge_cases = String(raw.edge_cases ?? raw.edgeCases ?? '').trim()
    if (!definition && !basic_usage) return null
    const depthRaw = raw.depth
    const depth =
      depthRaw === 'basic' ||
      depthRaw === 'intermediate' ||
      depthRaw === 'advanced'
        ? depthRaw
        : undefined
    return {
      definition,
      basic_usage,
      examples,
      edge_cases: edge_cases || undefined,
      depth,
    }
  } catch {
    return null
  }
}

/** Infer teaching depth from structured key_term fields. */
export function inferDepthFromKeyTerm(
  keyTerm: KeyTermStructuredContent
): ConceptDepthLevel {
  if (keyTerm.depth) return keyTerm.depth
  if (keyTerm.edge_cases?.trim()) return 'advanced'

  const combined = [
    keyTerm.definition,
    keyTerm.basic_usage,
    keyTerm.examples,
  ]
    .join('\n')
    .toLowerCase()

  if (
    /\b(edge case|corner case|nested loop|infinite loop|what happens if|exception)\b/.test(
      combined
    )
  ) {
    return 'advanced'
  }

  if (
    /\b(for|while)\b/.test(combined) &&
    /\b(if|elif|else)\b/.test(combined) &&
    keyTerm.examples.trim()
  ) {
    return 'intermediate'
  }

  if (keyTerm.examples.trim()) return 'intermediate'
  return 'basic'
}

/** Markdown for prompts and lesson display (no UI component changes). */
export function keyTermStructuredToMarkdown(
  keyTerm: KeyTermStructuredContent,
  title?: string
): string {
  const parts: string[] = []
  if (title?.trim()) {
    parts.push(`**${title.trim()}**`)
  }
  if (keyTerm.definition) {
    parts.push(`**Definition:** ${keyTerm.definition}`)
  }
  if (keyTerm.basic_usage) {
    parts.push(`**Basic usage:** ${keyTerm.basic_usage}`)
  }
  if (keyTerm.examples?.trim()) {
    parts.push(`**Examples:**\n${keyTerm.examples.trim()}`)
  }
  if (keyTerm.edge_cases?.trim()) {
    parts.push(`**Edge cases:**\n${keyTerm.edge_cases.trim()}`)
  }
  return parts.join('\n\n')
}

export function resolveKeyTermDisplayContent(
  content: string,
  title?: string
): string {
  const structured = parseKeyTermContent(content)
  if (structured) {
    return keyTermStructuredToMarkdown(structured, title)
  }
  return content
}

export function maxConceptDepth(
  a: ConceptDepthLevel,
  b: ConceptDepthLevel
): ConceptDepthLevel {
  return CONCEPT_DEPTH_ORDER[a] >= CONCEPT_DEPTH_ORDER[b] ? a : b
}
