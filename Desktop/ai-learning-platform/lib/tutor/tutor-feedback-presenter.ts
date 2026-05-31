/**
 * Display-only tutor response formatting for guided lesson UI.
 * No database, scoring, or session persistence — maps engine output → UI blocks.
 */

import {
  buildAdaptiveExplanation,
  buildAdaptiveHintBody,
  buildMandatoryNextAction,
} from '@/lib/tutor/tutor-coaching-cycle'
import {
  pickTutorEncouragementCloser,
  pickTutorOpener,
} from '@/lib/tutor/tutor-encouragement-display'

export type FormatTutorOptions = {
  /** Avoid repeating the same opener/closer back-to-back in a session. */
  recentPhrases?: string[]
}

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type TutorFeedbackStatus = 'correct' | 'partial' | 'wrong'

/** Normalized tutor payload from session API / lesson UI state. */
export type TutorResponse = {
  status: TutorFeedbackStatus
  feedback: string
  evaluation: string
  hint?: string
  encouragement?: string
  attemptCount?: number
  question?: string
  shouldAdvance?: boolean
  nextStepLabel?: string
  isFinalStep?: boolean
  score?: number
}

export type TutorFormattedBlockId =
  | 'question'
  | 'encouragement'
  | 'explanation'
  | 'correction'
  | 'hint'
  | 'next_step'

export type TutorFormattedBlock = {
  id: TutorFormattedBlockId
  title: string
  body: string
  tone: 'success' | 'warning' | 'neutral' | 'action'
}

/** Structured blocks for conversational tutor UI (Coursiv-style). */
export type TutorFormattedResponse = {
  status: TutorFeedbackStatus
  /** Short opener — encouragement / tone-setter (thinking → answer flow). */
  headline: string
  encouragement: string
  mainExplanation: string
  /** Gap-focused note when partial/wrong; null when fully correct. */
  correctionFeedback: string | null
  hint: string | null
  nextStep: string
  blocks: TutorFormattedBlock[]
}

/** Full UI-ready state for tutor components. */
export type TutorUIState = {
  status: TutorFeedbackStatus
  headline: string
  encouragement: string
  mainExplanation: string
  correctionFeedback: string | null
  hint: string | null
  nextStep: string
  formatted: TutorFormattedResponse
  sections: TutorCoachSection[]
}

/** @deprecated Alias — use TutorResponse */
export type TutorCoachPresentationInput = TutorResponse & {
  shouldAdvance: boolean
}

export type TutorCoachSectionId =
  | 'question'
  | 'feedback'
  | 'explanation'
  | 'hint'
  | 'next_step'
  | 'got_right'
  | 'missed'
  | 'next'
  | 'try_again'
  | 'takeaway'

export type TutorCoachSection = {
  id: TutorCoachSectionId
  title: string
  body: string
  tone: 'success' | 'warning' | 'neutral' | 'action'
  phase: 'question' | 'feedback' | 'explanation' | 'hint' | 'next_step'
}

// ---------------------------------------------------------------------------
// Copy (presentation only)
// ---------------------------------------------------------------------------

const SECTION_LABEL: Record<TutorFormattedBlockId, string> = {
  question: 'Prompt',
  encouragement: '',
  explanation: 'Explanation',
  correction: 'Gentle correction',
  hint: 'Hint',
  next_step: 'Your next move',
}

function normalizeResponse(response: TutorResponse): Required<
  Pick<TutorResponse, 'status' | 'feedback' | 'evaluation'>
> &
  TutorResponse {
  return {
    status: response.status,
    feedback: response.feedback ?? '',
    evaluation: response.evaluation ?? '',
    hint: response.hint,
    encouragement: response.encouragement,
    attemptCount: response.attemptCount,
    question: response.question,
    shouldAdvance: response.shouldAdvance,
    nextStepLabel: response.nextStepLabel,
    isFinalStep: response.isFinalStep,
    score: response.score,
  }
}

// ---------------------------------------------------------------------------
// Extractors
// ---------------------------------------------------------------------------

export function extractEncouragement(
  response: TutorResponse,
  options?: FormatTutorOptions
): string {
  const r = normalizeResponse(response)
  const trimmed = r.encouragement?.trim()
  if (trimmed) return trimmed
  const attempt = Math.max(1, r.attemptCount ?? 1)
  const seed = r.feedback.slice(0, 24)
  const recent = options?.recentPhrases ?? []
  return pickTutorEncouragementCloser(r.status, attempt, seed, recent)
}

export function extractMainExplanation(response: TutorResponse): string {
  const r = normalizeResponse(response)
  const attempt = Math.max(1, r.attemptCount ?? 1)

  const adaptive = buildAdaptiveExplanation({
    status: r.status,
    feedback: r.feedback,
    evaluation: r.evaluation,
    attemptNumber: attempt,
  })

  if (adaptive?.trim()) return adaptive.trim()

  if (r.status === 'correct') {
    return (
      r.feedback.trim() ||
      'Your answer matches what this step is checking for.'
    )
  }

  if (r.status === 'partial') {
    return (
      r.feedback.trim() ||
      'You have part of the right idea — tighten the core concept in one sentence.'
    )
  }

  return (
    r.feedback.trim() ||
    r.evaluation.trim() ||
    'Re-read the lesson idea, then answer in your own words.'
  )
}

function extractCorrectionFeedback(response: TutorResponse): string | null {
  const r = normalizeResponse(response)
  if (r.status === 'correct') return null

  const evaluation = r.evaluation.trim()
  if (evaluation) return evaluation

  if (r.status === 'partial') {
    return 'Add the core idea from the lesson in one clear sentence.'
  }

  return 'The main concept for this step is not clear yet.'
}

function extractHint(response: TutorResponse): string | null {
  const r = normalizeResponse(response)
  const attempt = Math.max(1, r.attemptCount ?? 1)
  return buildAdaptiveHintBody(r.hint, attempt, r.status)
}

function extractNextStep(response: TutorResponse): string {
  const r = normalizeResponse(response)
  return buildMandatoryNextAction({
    status: r.status,
    shouldAdvance: Boolean(r.shouldAdvance),
    nextStepLabel: r.nextStepLabel,
    isFinalStep: r.isFinalStep,
  })
}

// ---------------------------------------------------------------------------
// Formatter
// ---------------------------------------------------------------------------

export function formatTutorResponse(
  response: TutorResponse,
  options?: FormatTutorOptions
): TutorFormattedResponse {
  const r = normalizeResponse(response)
  const attempt = Math.max(1, r.attemptCount ?? 1)
  const seed = r.feedback.slice(0, 24)
  const recent = options?.recentPhrases ?? []

  const headline = pickTutorOpener(r.status, attempt, seed, recent)
  const encouragement = extractEncouragement(r, options)
  const mainExplanation = extractMainExplanation(r)
  const correctionFeedback = extractCorrectionFeedback(r)
  const hint = extractHint(r)
  const nextStep = extractNextStep(r)

  const blocks: TutorFormattedBlock[] = []

  const question = r.question?.trim()
  if (question) {
    blocks.push({
      id: 'question',
      title: SECTION_LABEL.question,
      body: question,
      tone: 'neutral',
    })
  }

  blocks.push({
    id: 'explanation',
    title: SECTION_LABEL.explanation,
    body: mainExplanation,
    tone: r.status === 'correct' ? 'success' : 'neutral',
  })

  if (correctionFeedback) {
    blocks.push({
      id: 'correction',
      title: SECTION_LABEL.correction,
      body: correctionFeedback,
      tone: 'warning',
    })
  }

  blocks.push({
    id: 'encouragement',
    title: SECTION_LABEL.encouragement,
    body: encouragement,
    tone:
      r.status === 'correct'
        ? 'success'
        : r.status === 'partial'
          ? 'warning'
          : 'neutral',
  })

  if (hint) {
    blocks.push({
      id: 'hint',
      title: SECTION_LABEL.hint,
      body: hint,
      tone: 'neutral',
    })
  }

  blocks.push({
    id: 'next_step',
    title: SECTION_LABEL.next_step,
    body: nextStep,
    tone: 'action',
  })

  return {
    status: r.status,
    headline,
    encouragement,
    mainExplanation,
    correctionFeedback,
    hint,
    nextStep,
    blocks,
  }
}

export function buildTutorUIState(
  response: TutorResponse,
  options?: FormatTutorOptions
): TutorUIState {
  const formatted = formatTutorResponse(response, options)
  return {
    status: formatted.status,
    headline: formatted.headline,
    encouragement: formatted.encouragement,
    mainExplanation: formatted.mainExplanation,
    correctionFeedback: formatted.correctionFeedback,
    hint: formatted.hint,
    nextStep: formatted.nextStep,
    formatted,
    sections: buildTutorCoachSections(response, options),
  }
}

// ---------------------------------------------------------------------------
// Legacy section builder (TutorCoachThread / TutorFeedbackPanel)
// ---------------------------------------------------------------------------

function formattedBlockToCoachSection(
  block: TutorFormattedBlock
): TutorCoachSection {
  const idMap: Record<TutorFormattedBlockId, TutorCoachSectionId> = {
    question: 'question',
    encouragement: 'feedback',
    explanation: 'explanation',
    correction: 'missed',
    hint: 'hint',
    next_step: 'next_step',
  }

  const phaseMap: Record<TutorFormattedBlockId, TutorCoachSection['phase']> = {
    question: 'question',
    encouragement: 'feedback',
    explanation: 'explanation',
    correction: 'feedback',
    hint: 'hint',
    next_step: 'next_step',
  }

  return {
    id: idMap[block.id],
    title: block.title,
    body: block.body,
    tone: block.tone,
    phase: phaseMap[block.id],
  }
}

export function buildTutorCoachSections(
  input: TutorCoachPresentationInput | TutorResponse,
  options?: FormatTutorOptions
): TutorCoachSection[] {
  const formatted = formatTutorResponse(input, options)
  return formatted.blocks
    .filter((block) => block.id !== 'encouragement' || block.body.trim())
    .map(formattedBlockToCoachSection)
}

export function statusHeadline(
  input: TutorCoachPresentationInput | TutorResponse,
  options?: FormatTutorOptions
): string {
  return formatTutorResponse(input, options).headline
}
