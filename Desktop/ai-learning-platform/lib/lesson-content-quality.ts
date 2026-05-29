/**
 * Tutor-style lesson content enrichment: depth, examples, and full concept coverage.
 */
import {
  parseKeyTermContent,
  type KeyTermStructuredContent,
} from '@/lib/key-term-content'
import type { LessonSection } from '@/lib/types'

function sectionHasBody(section: LessonSection): boolean {
  return Boolean(section.content.trim() || section.title.trim())
}

export type LessonContentContext = {
  lessonId: string
  lessonTitle?: string | null
  moduleTitle?: string | null
  legacyContent?: string | null
}

const MIN_EXPLANATION_CHARS = 320
const MIN_EXAMPLE_CHARS = 140
const MIN_KEY_TERM_DEFINITION_CHARS = 48

export type LessonContentEnrichmentResult = {
  sections: LessonSection[]
  enrichedTypes: string[]
}

function toSentence(text: string): string {
  const compact = text.replace(/\s+/g, ' ').trim()
  if (!compact) return ''
  return /[.!?]$/.test(compact) ? compact : `${compact}.`
}

function titleCaseTerm(term: string): string {
  return term
    .split(' ')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ')
}

function stripToCoreProse(content: string): string {
  return content
    .replace(/^#+\s+/gm, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\n+/g, ' ')
    .trim()
}

function explanationHasTeachingDepth(content: string): boolean {
  return (
    /step[- ]by[- ]step/i.test(content) &&
    /why this works/i.test(content) &&
    /common mistake/i.test(content) &&
    /real[- ]world/i.test(content)
  )
}

function explanationNeedsEnrichment(content: string): boolean {
  const body = content.trim()
  if (body.length < MIN_EXPLANATION_CHARS) return true
  return !explanationHasTeachingDepth(body)
}

function exampleNeedsEnrichment(content: string, concepts: string[]): boolean {
  if (content.trim().length < MIN_EXAMPLE_CHARS) return true
  const lower = content.toLowerCase()
  const covered = concepts.filter((c) => lower.includes(c.toLowerCase().split(' ')[0]))
  return covered.length < Math.min(concepts.length, 1)
}

function keyTermNeedsEnrichment(content: string, title: string): boolean {
  const structured = parseKeyTermContent(content)
  if (!structured) return true
  if (structured.definition.length < MIN_KEY_TERM_DEFINITION_CHARS) return true
  if (!/mistake|common/i.test(structured.edge_cases ?? '')) return true
  if (!/real|world|usage/i.test(structured.examples ?? '')) return true
  if (!structured.basic_usage.toLowerCase().includes(title.toLowerCase().split(' ')[0])) {
    return true
  }
  return false
}

export function collectLessonConcepts(
  sections: LessonSection[],
  context: LessonContentContext
): string[] {
  const ordered: string[] = []
  const seen = new Set<string>()

  const add = (raw: string) => {
    const label = titleCaseTerm(raw.trim())
    const key = label.toLowerCase()
    if (!label || seen.has(key)) return
    seen.add(key)
    ordered.push(label)
  }

  for (const section of sections) {
    if (section.type === 'key_term' && section.title.trim()) {
      add(section.title)
    }
  }

  const explanation = sections.find((s) => s.type === 'explanation' && sectionHasBody(s))
  if (explanation) {
    const words = stripToCoreProse(explanation.content)
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 5)
    const freq = new Map<string, number>()
    const banned = new Set(
      `${context.lessonTitle} ${context.moduleTitle}`.toLowerCase().split(/\s+/)
    )
    for (const w of words) {
      if (banned.has(w)) continue
      freq.set(w, (freq.get(w) ?? 0) + 1)
    }
    const ranked = [...freq.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([w]) => titleCaseTerm(w))
    for (const term of ranked.slice(0, 4)) add(term)
  }

  if (ordered.length === 0) {
    add('Core Concept')
  }

  return ordered.slice(0, 4)
}

export function buildTutorStyleExplanation(args: {
  lessonTitle: string
  moduleTitle: string
  coreIdea: string
  concepts: string[]
}): string {
  const lessonTitle = args.lessonTitle.trim() || 'this lesson'
  const moduleTitle = args.moduleTitle.trim() || 'this module'
  const concepts = args.concepts.slice(0, 3)
  const focus = concepts[0] ?? 'the main idea'
  const core =
    stripToCoreProse(args.coreIdea).slice(0, 520) ||
    `${lessonTitle} builds one clear idea you can reuse in ${moduleTitle}.`

  return [
    '## In simple terms',
    `Think of **${lessonTitle}** as a short conversation: you learn **${focus}** in plain language first, then see it in action.`,
    '',
    '### Core idea',
    core,
    '',
    '## Step-by-step',
    `1. **Name the goal** — Know what **${focus}** means before you use it.`,
    '2. **Follow the logic** — Read each step below in order; do not skip the definition.',
    '3. **Check with the example** — The worked example shows the same idea in a realistic situation.',
    concepts.length > 1
      ? `4. **Connect related ideas** — This lesson also covers **${concepts.slice(1).join('** and **')}**.`
      : '',
    '',
    '## Why this works',
    `This approach works because **${focus}** gives you a single thread to follow. You define the idea, apply it the same way each time, and compare your result to what the lesson showed—so you are not guessing from scattered notes.`,
    '',
    '## Common mistakes',
    `- Moving on before you can explain **${focus}** in your own words.`,
    '- Mixing in ideas that never appeared in this lesson.',
    '- Trying practice before reading the worked example.',
    concepts.length > 1
      ? `- Confusing **${concepts[1]}** with **${focus}** when they play different roles.`
      : '',
    '',
    '## Real-world usage',
    `On real projects in **${moduleTitle}**, teams use **${focus}** when they need a repeatable way to explain decisions to others—the same pattern you practice here.`,
  ]
    .filter((line) => line !== '')
    .join('\n')
}

export function buildRichKeyTermContent(
  term: string,
  args: {
    lessonTitle: string
    moduleTitle: string
    explanationRef: string
  }
): KeyTermStructuredContent {
  const lessonTitle = args.lessonTitle.trim() || 'this lesson'
  const moduleTitle = args.moduleTitle.trim() || 'this module'
  const ref = stripToCoreProse(args.explanationRef).slice(0, 220)

  return {
    definition: toSentence(
      `**${term}** is a specific idea in ${lessonTitle}: it names what you are learning in ${moduleTitle}, not a vague label. You use it when the task matches the explanation you just read.`
    ),
    basic_usage: toSentence(
      `Use **${term}** when the situation fits the lesson steps—define it first, then apply it. Why this works: you keep one clear idea in mind instead of jumping between unrelated topics.`
    ),
    examples: [
      '**Real-world usage:**',
      `Professionals mention **${term}** when they walk someone through a ${moduleTitle} task for the first time.`,
      '',
      '**In this lesson:**',
      ref || `See how **${term}** appears in the explanation and worked example.`,
    ].join('\n'),
    edge_cases: [
      '**Common mistakes:**',
      `(1) Using **${term}** without defining it in your own words.`,
      '(2) Combining it with ideas that were never taught in this lesson.',
      `(3) Skipping the example that demonstrates **${term}** before practice.`,
    ].join('\n'),
    depth: 'basic',
  }
}

export function serializeKeyTermContent(payload: KeyTermStructuredContent): string {
  return JSON.stringify(payload)
}

export function buildTutorStyleExample(args: {
  concepts: string[]
  lessonTitle: string
  moduleTitle: string
}): string {
  const lessonTitle = args.lessonTitle.trim() || 'this lesson'
  const moduleTitle = args.moduleTitle.trim() || 'this module'
  const concepts = args.concepts.slice(0, 3)
  const primary = concepts[0] ?? 'the core concept'

  const conceptBlocks = concepts
    .map(
      (term, index) => `### Step ${index + 1}: Use **${term}**

**Scenario:** You are learning **${lessonTitle}** in **${moduleTitle}**.

1. State what **${term}** means in one clear sentence.
2. Apply it to the situation described in the explanation.
3. Compare your result to the lesson steps.

\`\`\`text
# Applying ${term}
# Follow the same order as the explanation section.
step_1 = "define ${term}"
step_2 = "apply to the task"
step_3 = "check against the lesson"
\`\`\`
`
    )
    .join('\n')

  return [
    '## Worked example (walkthrough)',
    `This example uses every key idea from the lesson—**${concepts.join('**, **')}**—so you see each one before practice.`,
    '',
    conceptBlocks,
    '## Why this works',
    `Each step mirrors the explanation: you define **${primary}**, apply it, then check your work. That is the same path you will use in guided practice.`,
    '',
    '## Common mistakes in examples',
    '- Copying the code without saying what each step means.',
    '- Leaving out a key term that the lesson defined.',
    '',
    '## Real-world usage',
    `In ${moduleTitle}, this pattern appears whenever someone teaches **${primary}** on the job—define, apply, verify.`,
  ].join('\n')
}

function enrichObjective(
  section: LessonSection,
  context: LessonContentContext,
  concepts: string[]
): LessonSection {
  const body = section.content.trim()
  if (body.length >= 120) return section
  const lessonTitle = context.lessonTitle?.trim() || 'this lesson'
  return {
    ...section,
    content: toSentence(
      `By the end of ${lessonTitle}, you will define and use ${concepts.slice(0, 2).join(' and ')} with confidence, understand why the approach works, and avoid the common mistakes listed in the explanation.`
    ),
  }
}

function enrichExplanation(
  section: LessonSection,
  context: LessonContentContext,
  concepts: string[]
): LessonSection {
  if (!explanationNeedsEnrichment(section.content)) return section

  const lessonTitle = context.lessonTitle?.trim() || 'this lesson'
  const moduleTitle = context.moduleTitle?.trim() || 'this module'
  const coreIdea = stripToCoreProse(section.content)
  const enriched = buildTutorStyleExplanation({
    lessonTitle,
    moduleTitle,
    coreIdea,
    concepts,
  })

  const preserveOriginal =
    coreIdea.length > 90 &&
    !enriched.toLowerCase().includes(coreIdea.slice(0, 60).toLowerCase())

  const content = preserveOriginal
    ? `${enriched}\n\n---\n\n### Additional lesson material\n\n${section.content.trim()}`
    : enriched

  return { ...section, content }
}

function enrichKeyTerm(
  section: LessonSection,
  context: LessonContentContext,
  explanationRef: string
): LessonSection {
  const title = section.title.trim() || 'Key term'
  if (!keyTermNeedsEnrichment(section.content, title)) {
    const structured = parseKeyTermContent(section.content)
    if (structured && !explanationRef.toLowerCase().includes(title.toLowerCase().split(' ')[0])) {
      /* still ok */
    } else if (structured) {
      return section
    }
  }

  const payload = buildRichKeyTermContent(title, {
    lessonTitle: context.lessonTitle?.trim() || 'this lesson',
    moduleTitle: context.moduleTitle?.trim() || 'this module',
    explanationRef,
  })

  return {
    ...section,
    content: serializeKeyTermContent(payload),
  }
}

function enrichExample(
  section: LessonSection,
  context: LessonContentContext,
  concepts: string[]
): LessonSection {
  if (!exampleNeedsEnrichment(section.content, concepts)) return section

  const enriched = buildTutorStyleExample({
    concepts,
    lessonTitle: context.lessonTitle?.trim() || 'this lesson',
    moduleTitle: context.moduleTitle?.trim() || 'this module',
  })

  const original = section.content.trim()
  const content =
    original.length > 100 && !enriched.toLowerCase().includes(original.slice(0, 50).toLowerCase())
      ? `${enriched}\n\n---\n\n### Original example notes\n\n${original}`
      : enriched

  return { ...section, content }
}

function enrichSummary(
  section: LessonSection,
  concepts: string[],
  context: LessonContentContext
): LessonSection {
  if (section.content.trim().length >= 160) return section
  const lessonTitle = context.lessonTitle?.trim() || 'this lesson'
  return {
    ...section,
    content: [
      `## Recap`,
      `You learned **${concepts.join('**, **')}** in ${lessonTitle}.`,
      '',
      '- You can define each term in plain language.',
      '- You know why the approach works and which mistakes to avoid.',
      '- You saw each idea in the worked example before practice.',
    ].join('\n'),
  }
}

function ensureExplanationMentionsConcept(
  sections: LessonSection[],
  term: string
): LessonSection[] {
  const needle = term.toLowerCase().split(' ')[0]
  return sections.map((section) => {
    if (section.type !== 'explanation') return section
    if (section.content.toLowerCase().includes(needle)) return section
    return {
      ...section,
      content: `${section.content.trim()}\n\n- **${term}** is introduced here as a key idea for this lesson.`,
    }
  })
}

function ensureExampleUsesConcept(
  sections: LessonSection[],
  term: string
): LessonSection[] {
  return sections.map((section) => {
    if (section.type !== 'example') return section
    if (section.content.toLowerCase().includes(term.toLowerCase().split(' ')[0])) {
      return section
    }
    return {
      ...section,
      content: `${section.content.trim()}\n\n### Quick application: **${term}**\n\nApply **${term}** using the same three steps as the main walkthrough.`,
    }
  })
}

function ensureKeyTermForConcept(
  sections: LessonSection[],
  term: string,
  context: LessonContentContext,
  explanationRef: string,
  orderSeed: number
): LessonSection[] {
  const exists = sections.some(
    (s) =>
      s.type === 'key_term' &&
      s.title.trim().toLowerCase() === term.trim().toLowerCase()
  )
  if (exists) return sections

  const payload = buildRichKeyTermContent(term, {
    lessonTitle: context.lessonTitle?.trim() || 'this lesson',
    moduleTitle: context.moduleTitle?.trim() || 'this module',
    explanationRef,
  })

  return [
    ...sections,
    {
      id: `${context.lessonId}-enriched-key-term-${orderSeed}-${term.replace(/\s+/g, '-').toLowerCase()}`,
      lesson_id: context.lessonId,
      type: 'key_term',
      title: term,
      content: serializeKeyTermContent(payload),
      order: 32 + orderSeed,
    },
  ]
}

/**
 * Enriches explanations, examples, and key terms; ensures each concept is defined, explained, and exemplified.
 */
export function enrichLessonTeachingContent(
  sections: LessonSection[],
  context: LessonContentContext
): LessonContentEnrichmentResult {
  const enrichedTypes: string[] = []
  const concepts = collectLessonConcepts(sections, context)

  let explanationRef = ''
  for (const section of sections) {
    if (section.type === 'explanation' && sectionHasBody(section)) {
      explanationRef = stripToCoreProse(section.content)
      break
    }
  }
  if (!explanationRef) {
    explanationRef = String(context.legacyContent ?? '').trim()
  }

  let working = sections.map((section) => {
    if (section.type === 'objective') {
      const next = enrichObjective(section, context, concepts)
      if (next.content !== section.content) enrichedTypes.push('objective')
      return next
    }
    if (section.type === 'explanation') {
      const next = enrichExplanation(section, context, concepts)
      if (next.content !== section.content) enrichedTypes.push('explanation')
      explanationRef = stripToCoreProse(next.content)
      return next
    }
    if (section.type === 'key_term') {
      const next = enrichKeyTerm(section, context, explanationRef)
      if (next.content !== section.content) enrichedTypes.push('key_term')
      return next
    }
    if (section.type === 'example') {
      const next = enrichExample(section, context, concepts)
      if (next.content !== section.content) enrichedTypes.push('example')
      return next
    }
    if (section.type === 'summary') {
      const next = enrichSummary(section, concepts, context)
      if (next.content !== section.content) enrichedTypes.push('summary')
      return next
    }
    return section
  })

  for (let i = 0; i < concepts.length; i++) {
    const term = concepts[i]
    working = ensureKeyTermForConcept(working, term, context, explanationRef, i)
    working = ensureExplanationMentionsConcept(working, term)
    working = working.map((section) => {
      if (section.type !== 'key_term') return section
      if (section.title.trim().toLowerCase() !== term.trim().toLowerCase()) {
        return section
      }
      const next = enrichKeyTerm(section, context, explanationRef)
      if (next.content !== section.content) enrichedTypes.push(`key_term:${term}`)
      return next
    })
    working = ensureExampleUsesConcept(working, term)
  }

  const hasExample = working.some((s) => s.type === 'example' && sectionHasBody(s))
  if (!hasExample) {
    working.push({
      id: `${context.lessonId}-enriched-example`,
      lesson_id: context.lessonId,
      type: 'example',
      title: 'Worked example',
      content: buildTutorStyleExample({
        concepts,
        lessonTitle: context.lessonTitle?.trim() || 'this lesson',
        moduleTitle: context.moduleTitle?.trim() || 'this module',
      }),
      order: 40,
    })
    enrichedTypes.push('example')
  }

  return {
    sections: working,
    enrichedTypes: [...new Set(enrichedTypes)],
  }
}
