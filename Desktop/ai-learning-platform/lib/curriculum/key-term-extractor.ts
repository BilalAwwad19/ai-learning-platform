import type { ConceptDepthLevel } from '@/lib/key-term-content'
import {
  detectConceptCandidates,
  normalizeTerm,
  textMentionsTerm,
} from '@/lib/curriculum/concept-detector'
import type { CurriculumSegment, ExtractedKeyTerm } from '@/lib/curriculum/types'

function splitSentences(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 12)
}

function sentenceDefiningTerm(sentences: string[], term: string): string | null {
  const t = normalizeTerm(term)
  for (const s of sentences) {
    if (!textMentionsTerm(s, t)) continue
    if (
      new RegExp(`\\b${t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(s) &&
      (/\bis\b|\bmeans\b|\brefers\b|\bused\b|\ballows\b|\bstops\b|\bskips\b/i.test(s) ||
        s.length > 30)
    ) {
      return s
    }
  }
  return sentences.find((s) => textMentionsTerm(s, t)) ?? null
}

function inferDepthFromTeaching(
  term: string,
  definition: string,
  example: string
): ConceptDepthLevel {
  const combined = `${definition}\n${example}`.toLowerCase()
  if (
    /\b(edge case|corner case|nested|infinite loop|what happens if)\b/.test(
      combined
    )
  ) {
    return 'advanced'
  }
  if (
    /\b(for|while)\b/.test(combined) &&
    /\b(if|elif)\b/.test(combined)
  ) {
    return 'intermediate'
  }
  if (/\b(for|while)\b/.test(combined) || example.trim().length > 40) {
    return 'intermediate'
  }
  return 'basic'
}

function extractExampleForTerm(examples: string[], term: string): string {
  const t = normalizeTerm(term)
  for (const ex of examples) {
    if (textMentionsTerm(ex, t)) return ex.trim()
  }
  if (examples.length > 0) return examples[0].trim()
  return ''
}

/**
 * Extract key terms only when present in explanation or examples.
 */
export function extractKeyTerms(
  explanation: string,
  examples: string[]
): ExtractedKeyTerm[] {
  const corpus = [explanation, ...examples].join('\n\n')
  const sentences = splitSentences(corpus)
  const candidates = detectConceptCandidates(corpus)

  const terms: ExtractedKeyTerm[] = []

  for (const term of candidates) {
    if (!textMentionsTerm(corpus, term)) continue

    const definition =
      sentenceDefiningTerm(sentences, term) ??
      `See the lesson explanation for how \`${term}\` is used.`

    if (!textMentionsTerm(definition, term) && !definition.includes(term)) {
      continue
    }

    const basic_usage = sentenceDefiningTerm(
      sentences.filter((s) => /\buse\b|\bplace\b|\bwrite\b|\binside\b/i.test(s)),
      term
    ) ??
      `Use \`${term}\` only as described in the lesson text above.`

    const example = extractExampleForTerm(examples, term)
    const depth = inferDepthFromTeaching(term, definition, example)

    terms.push({
      term: normalizeTerm(term),
      definition: definition.trim(),
      basic_usage: basic_usage.trim(),
      example: example.trim(),
      depth,
    })
  }

  return terms.filter((t, i, arr) => arr.findIndex((x) => x.term === t.term) === i)
}

export function extractKeyTermsFromSegment(
  segment: CurriculumSegment
): ExtractedKeyTerm[] {
  const fromRaw = segment.rawConcepts
    .map((raw) => normalizeTerm(raw))
    .filter((t) => textMentionsTerm(`${segment.explanation}\n${segment.examples.join('\n')}`, t))

  const extracted = extractKeyTerms(segment.explanation, segment.examples)
  const byTerm = new Map<string, ExtractedKeyTerm>()

  for (const kt of extracted) {
    byTerm.set(kt.term, kt)
  }

  for (const term of fromRaw) {
    if (byTerm.has(term)) continue
    if (!textMentionsTerm(segment.explanation, term)) continue
    const extra = extractKeyTerms(segment.explanation, segment.examples).find(
      (k) => k.term === term
    )
    if (extra) byTerm.set(term, extra)
  }

  return [...byTerm.values()]
}
