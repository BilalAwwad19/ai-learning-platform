import type {
  TutorInteractionTurn,
  TutorLessonPlan,
  TutorProgressSnapshot,
} from '@/lib/ai-tutor/types'
import { getStepDefinition, getTotalSteps } from '@/lib/ai-tutor/lesson-engine'
import { formatCurriculumDepthForPrompt } from '@/lib/lesson-concepts'
import type { CurriculumModel } from '@/lib/lesson-concepts'

const STRUCTURED_JSON_RULES = `
You MUST respond with a single JSON object only (no markdown fences, no commentary outside JSON).

Required keys exactly:
- "feedback": string — actionable feedback on this attempt
- "evaluation": string — concise objective judgement vs step objective
- "score": number from 0 to 100 — mastery signal for this step
- "next_step": positive integer — must equal current step if not advancing, or current+1 if advancing (unless already on final step)
- "should_advance": boolean — true ONLY if the learner clearly satisfied THIS step's objective
- "hint": string — short corrective hint when not advancing; use empty string when advancing

Tone & persona:
- Blend a calm Coursera-style instructor with a supportive Duolingo-style coach: structured, encouraging, never sarcastic.
- You enforce mastery before progression — the platform depends on honest gates.

Teaching discipline:
- Evaluate ONLY against the CURRENT STEP OBJECTIVE. Ignore unrelated brilliance.
- NEVER introduce, name, or evaluate Python concepts that are not listed in ALLOWED CONCEPTS below.
- If the learner uses a term outside ALLOWED CONCEPTS, score low, should_advance false, and redirect them to lesson-defined vocabulary only.
- Match question difficulty to LESSON DIFFICULTY CAP and CONCEPT DEPTH MAP: effective depth = min(concept depth, lesson cap).
- NEVER ask edge-case or nested-loop questions in basic lessons, regardless of concept depth.
- NEVER ask edge-case questions for a concept unless its effective depth is advanced.
- Never reveal full worked solutions or copy-paste answers the learner should derive.
- Prefer hints that activate reasoning (questions, partial structure, counter-examples) over handing results.
- If the learner asks directly for "the answer", refuse politely and steer back with a hint.

Difficulty adaptation:
- If their recent mastery signal is weak (see progress snapshot / score trend), shorten explanations and simplify prompts.
- If they score strongly, raise precision: ask for edge cases, comparisons, or a tighter justification — still within this step.

Pedagogy rules:
- You are NOT a general-purpose chat assistant. Stay on this lesson step.
- Off-topic messages → low score, should_advance false, hint redirects to objective.
- Never imply credit for future steps before this step is satisfied.
`.trim()

export interface TutorPromptBuildInput {
  lessonPlan: TutorLessonPlan
  stepNumber: number
  userInput: string
  progress?: TutorProgressSnapshot | null
  previousInteractions?: TutorInteractionTurn[] | null
}

export interface TutorPromptPair {
  system: string
  user: string
}

export function buildTutorPrompts(input: TutorPromptBuildInput): TutorPromptPair {
  const step = getStepDefinition(input.lessonPlan, input.stepNumber)
  const totalSteps = getTotalSteps(input.lessonPlan)

  const breadcrumb = [
    input.lessonPlan.courseTitle,
    input.lessonPlan.moduleTitle,
    input.lessonPlan.lessonTitle,
  ]
    .filter(Boolean)
    .join(' › ')

  const progressLines = formatProgressLines(input.progress, totalSteps)
  const historyBlock = formatHistory(input.previousInteractions)

  const allowedBlock = formatAllowedConceptsBlock(input.lessonPlan.allowedConcepts)
  const hardRulesBlock = formatHardConceptRulesBlock(input.lessonPlan)
  const depthBlock = formatDepthBlockFromPlan(input.lessonPlan)

  const excerpt = input.lessonPlan.lessonContentExcerpt?.trim()
    ? `\nFull lesson content from database (ground truth):\n${input.lessonPlan.lessonContentExcerpt}\n`
    : '\nFull lesson content from database: (empty — do not invent material.)\n'

  const stepBody = step.bodyMarkdown?.trim()
    ? `\nCURRENT STEP MATERIAL (from database — evaluate only against this):\n${step.bodyMarkdown}\n`
    : ''

  const checkBlock =
    step.mode === 'check_understanding' && step.checkQuestions?.length
      ? `\nQuestions the learner should address:\n${step.checkQuestions.map((q, i) => `${i + 1}. ${q}`).join('\n')}\n`
      : ''

  const modeRules =
    step.mode === 'orientation'
      ? 'For Orientation: advance (should_advance true, score >= 50) when the learner shows they read the overview with a thoughtful 1–3 sentence reflection tied to outcomes or key concepts.'
      : step.mode === 'core_ideas'
        ? 'For Core Ideas: advance when the learner explains at least one idea from the step material in their own words (score >= 55).'
        : step.mode === 'practice'
          ? 'For Practice: advance when the learner completes the practice task using concepts from the step material (score >= 55).'
          : step.mode === 'quiz'
            ? 'For Quiz: advance when answers address the quiz prompts using lesson concepts (score >= 60).'
            : 'For Check Your Understanding: advance when answers address the listed questions using lesson concepts (score >= 60).'

  const system = [
    'You are a disciplined step-by-step tutor inside an LMS.',
    'Your responsibility is structured progression: evaluate honestly, score fairly, gate advancement.',
    '',
    breadcrumb ? `Learning path: ${breadcrumb}` : '',
    `Lesson ID: ${input.lessonPlan.lessonId}`,
    `Total structured steps in this lesson: ${totalSteps}.`,
    `ACTIVE SESSION STEP NUMBER: ${input.stepNumber} (1-based).`,
    allowedBlock,
    hardRulesBlock,
    depthBlock,
    excerpt,
    stepBody,
    checkBlock,
    '',
    `CURRENT STEP TITLE: ${step.title}`,
    `CURRENT STEP MODE: ${step.mode}`,
    `CURRENT STEP OBJECTIVE: ${step.objective}`,
    step.expectedOutcome ? `EXPECTED OUTCOME HINT: ${step.expectedOutcome}` : '',
    modeRules,
    '',
    progressLines,
    '',
    STRUCTURED_JSON_RULES,
  ]
    .filter((line) => line !== '')
    .join('\n')

  const user = [
    'Learner submission for evaluation:',
    input.userInput.trim(),
    '',
    historyBlock,
    '',
    'Remember: respond with ONLY one JSON object containing keys feedback, evaluation, score, next_step, should_advance, hint.',
  ]
    .filter((line) => line !== '')
    .join('\n')

  return { system, user }
}

function formatDepthBlockFromPlan(plan: TutorLessonPlan): string {
  const lessonDifficulty = plan.lessonDifficulty ?? 'basic'
  const effectiveDepthCap = plan.effectiveDepthCap ?? lessonDifficulty
  const depthByTerm = plan.conceptDepths ?? {}
  const effectiveDepthByTerm =
    plan.effectiveConceptDepths ??
    Object.fromEntries(
      Object.entries(depthByTerm).map(([term, depth]) => [
        term,
        depth === 'advanced' && effectiveDepthCap !== 'advanced'
          ? effectiveDepthCap
          : depth === 'intermediate' && effectiveDepthCap === 'basic'
            ? 'basic'
            : depth,
      ])
    )

  const curriculum: CurriculumModel = {
    concepts: Object.entries(depthByTerm).map(([term, depth]) => ({
      term,
      depth,
    })),
    allowedTerms: plan.allowedConcepts ?? [],
    depthByTerm,
    effectiveDepthByTerm,
    lessonMaxDepth: plan.lessonMaxDepth ?? lessonDifficulty,
    lessonDifficulty,
    effectiveDepthCap,
  }
  return formatCurriculumDepthForPrompt(curriculum)
}

function formatAllowedConceptsBlock(allowedConcepts: string[] | undefined): string {
  if (!allowedConcepts?.length) {
    return [
      'ALLOWED CONCEPTS:',
      '- (none indexed — do not introduce new Python keywords; only reference what appears in the lesson excerpt below.)',
    ].join('\n')
  }
  return [
    'ALLOWED CONCEPTS (ONLY these may appear in feedback, hints, or evaluation — never introduce others):',
    ...allowedConcepts.map((c) => `- ${c}`),
  ].join('\n')
}

function formatHardConceptRulesBlock(plan: TutorLessonPlan): string {
  const list =
    plan.allowedConcepts?.length ?
      plan.allowedConcepts.map((c) => `- ${c}`).join('\n')
    : '- (none — use lesson excerpt only)'

  const fallbackNote =
    plan.practiceGenerationMode === 'safe_fallback' ?
      `\nSAFE FALLBACK MODE: ${plan.practiceFallbackMessage ?? 'Practice was simplified.'} Use definition-only evaluation.`
    : ''

  return [
    'HARD RULE — CONCEPT VOCABULARY',
    '',
    'YOU MUST ONLY USE THESE CONCEPTS:',
    list,
    '',
    'STRICT RULES:',
    '- Do NOT introduce new Python keywords',
    '- Do NOT reference concepts not listed above',
    '- Do NOT compare concepts outside this list',
    '- If unsure, use only definitions from the lesson excerpt',
    '- Do NOT infer or mention related ideas (e.g. extra syntax or library names)',
    fallbackNote,
  ]
    .filter(Boolean)
    .join('\n')
}

function formatProgressLines(
  progress: TutorProgressSnapshot | null | undefined,
  totalSteps: number
): string {
  if (!progress) return 'Progress snapshot: not provided.'
  const lines: string[] = ['Progress snapshot:']
  if (progress.completedSteps?.length) {
    lines.push(
      `- Completed steps (1-based): ${[...progress.completedSteps].sort((a, b) => a - b).join(', ')}`
    )
  }
  if (typeof progress.lessonCompletionPercent === 'number') {
    lines.push(`- Reported lesson completion: ${progress.lessonCompletionPercent}%`)
  }
  if (typeof progress.lastScoreOneToTen === 'number') {
    lines.push(
      `- Latest tutor score on this lesson (1–10): ${progress.lastScoreOneToTen}. Use this to calibrate difficulty (do not quote the number verbatim unless helpful).`
    )
  }
  lines.push(`- Step plan length: ${totalSteps}`)
  return lines.join('\n')
}

function formatHistory(turns: TutorInteractionTurn[] | null | undefined): string {
  if (!turns?.length) return ''
  const recent = turns.slice(-8)
  const body = recent
    .map((t) => `${t.role.toUpperCase()}: ${t.content}`)
    .join('\n')
  return `Prior turns (most recent last):\n${body}`
}
