/**
 * Dynamic concept detection from teaching text — no fixed language keyword list as sole source.
 */

const STOPWORDS = new Set([
  'a',
  'an',
  'the',
  'and',
  'or',
  'but',
  'if',
  'then',
  'else',
  'when',
  'where',
  'how',
  'what',
  'why',
  'who',
  'which',
  'this',
  'that',
  'these',
  'those',
  'it',
  'its',
  'is',
  'are',
  'was',
  'were',
  'be',
  'been',
  'being',
  'have',
  'has',
  'had',
  'do',
  'does',
  'did',
  'will',
  'would',
  'can',
  'could',
  'should',
  'may',
  'might',
  'must',
  'not',
  'no',
  'yes',
  'you',
  'your',
  'we',
  'our',
  'they',
  'their',
  'he',
  'she',
  'his',
  'her',
  'them',
  'i',
  'me',
  'my',
  'in',
  'on',
  'at',
  'to',
  'for',
  'of',
  'with',
  'by',
  'from',
  'as',
  'into',
  'through',
  'about',
  'above',
  'below',
  'between',
  'after',
  'before',
  'during',
  'while',
  'until',
  'because',
  'so',
  'than',
  'too',
  'very',
  'just',
  'also',
  'only',
  'even',
  'more',
  'most',
  'some',
  'any',
  'each',
  'every',
  'all',
  'both',
  'such',
  'like',
  'use',
  'using',
  'used',
  'make',
  'made',
  'see',
  'one',
  'two',
  'three',
  'first',
  'second',
  'next',
  'new',
  'old',
  'way',
  'ways',
  'part',
  'parts',
  'section',
  'chapter',
  'lesson',
  'example',
  'examples',
  'note',
  'notes',
  'following',
  'given',
  'here',
  'there',
  'now',
  'output',
  'input',
  'line',
  'lines',
  'code',
  'program',
  'python',
])

export function normalizeTerm(raw: string): string {
  return raw.trim().toLowerCase().replace(/\s+/g, ' ')
}

function isValidConceptToken(token: string): boolean {
  const t = normalizeTerm(token)
  if (!t || t.length < 2 || t.length > 48) return false
  if (STOPWORDS.has(t)) return false
  if (/^\d+$/.test(t)) return false
  if (!/^[a-z][a-z0-9_]*$/.test(t) && !/^[a-z]+(\s+[a-z]+)?$/.test(t)) {
    return false
  }
  return true
}

function scoreToken(map: Map<string, number>, token: string, weight = 1): void {
  const t = normalizeTerm(token)
  if (!isValidConceptToken(t)) return
  map.set(t, (map.get(t) ?? 0) + weight)
}

function extractCodeBlocks(text: string): string[] {
  const blocks: string[] = []
  const re = /```[\w]*\n([\s\S]*?)```/g
  for (const m of text.matchAll(re)) {
    if (m[1]?.trim()) blocks.push(m[1])
  }
  return blocks
}

function extractIdentifiersFromCode(code: string): string[] {
  const ids: string[] = []
  for (const m of code.matchAll(/\b[A-Za-z_][A-Za-z0-9_]*\b/g)) {
    ids.push(m[0])
  }
  return ids
}

/**
 * Detect concept candidates present in teaching corpus (explanation + examples).
 */
export function detectConceptCandidates(text: string): string[] {
  const scores = new Map<string, number>()
  const lower = text.toLowerCase()

  for (const m of text.matchAll(/`([^`\n]+)`/g)) {
    scoreToken(scores, m[1] ?? '', 3)
  }

  for (const block of extractCodeBlocks(text)) {
    for (const id of extractIdentifiersFromCode(block)) {
      scoreToken(scores, id, 2)
    }
  }

  for (const m of text.matchAll(/\*\*([^*\n]+)\*\*/g)) {
    scoreToken(scores, m[1] ?? '', 2)
  }

  for (const m of text.matchAll(
    /(?:^|\n)\s*(?:#{1,6}\s+)?([A-Za-z][A-Za-z0-9_\s]{1,40})(?:\s*[:—-]\s|\s+is\s+)/gm
  )) {
    scoreToken(scores, m[1] ?? '', 2)
  }

  for (const m of text.matchAll(
    /\b(?:called|known as|refers to|means)\s+[`"]?([A-Za-z_][\w]*)[`"]?/gi
  )) {
    scoreToken(scores, m[1] ?? '', 3)
  }

  return [...scores.entries()]
    .filter(([, s]) => s >= 2)
    .sort((a, b) => b[1] - a[1])
    .map(([term]) => term)
    .filter((term, i, arr) => arr.indexOf(term) === i)
    .slice(0, 24)
}

/** Whole-word presence check for validation. */
export function textMentionsTerm(text: string, term: string): boolean {
  const t = normalizeTerm(term)
  if (!t) return false
  const escaped = t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return new RegExp(`\\b${escaped}\\b`, 'i').test(text)
}

export function collectMentionedTerms(
  text: string,
  allowedTerms: string[]
): string[] {
  return allowedTerms.filter((term) => textMentionsTerm(text, term))
}

export function findUnknownTermsInText(
  text: string,
  allowedTerms: string[]
): string[] {
  const allowed = new Set(allowedTerms.map(normalizeTerm))
  const candidates = detectConceptCandidates(text)
  return candidates.filter((c) => !allowed.has(normalizeTerm(c)))
}
