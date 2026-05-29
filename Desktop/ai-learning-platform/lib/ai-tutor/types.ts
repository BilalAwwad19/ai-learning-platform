/**
 * Shared types for the AI Tutor Engine (no DB / HTTP coupling).
 * Callers supply lesson plans and snapshots until integration layers exist.
 */

export type GuidedStepMode =
  | 'orientation'
  | 'core_ideas'
  | 'check_understanding'
  | 'practice'
  | 'quiz'

export interface TutorLessonPlanStep {
  /** 1-based index, contiguous 1..n within a lesson plan */
  stepNumber: number
  title: string
  /** What the learner must demonstrate on this step */
  objective: string
  /** Optional rubric line for the model */
  expectedOutcome?: string
  /** Markdown body for this guided step (from lesson_sections.content) */
  bodyMarkdown: string
  mode: GuidedStepMode
  /** Source row in lesson_sections when built from DB sections */
  sectionId?: string
  sectionType?: 'practice' | 'quiz'
  checkQuestions?: string[]
  learningOutcomes?: string[]
  keyConcepts?: string[]
  estimatedDifficulty?: string
}

export interface TutorLessonPlan {
  lessonId: string
  lessonTitle?: string
  moduleTitle?: string
  courseTitle?: string
  steps: TutorLessonPlanStep[]
  /** Optional excerpt for grounding (keep small for prompts) */
  lessonContentExcerpt?: string
  /** Concepts from explanation, example, and key_term sections — tutor must not go beyond these */
  allowedConcepts?: string[]
  /** Per-term depth cap for questions (basic | intermediate | advanced) */
  conceptDepths?: Record<string, 'basic' | 'intermediate' | 'advanced'>
  /** Per-term effective depth after lesson cap */
  effectiveConceptDepths?: Record<string, 'basic' | 'intermediate' | 'advanced'>
  lessonMaxDepth?: 'basic' | 'intermediate' | 'advanced'
  lessonDifficulty?: 'basic' | 'intermediate' | 'advanced'
  effectiveDepthCap?: 'basic' | 'intermediate' | 'advanced'
  practiceGenerationMode?: 'curriculum' | 'safe_fallback'
  practiceFallbackMessage?: string
  forbiddenConceptsLog?: string[]
}

export interface TutorProgressSnapshot {
  /** Steps already validated complete for this lesson (1-based numbers) */
  completedSteps?: number[]
  /** 0–100 lesson-wide completion if known */
  lessonCompletionPercent?: number
  /** Latest tutor score on this lesson (1–10), used to adapt difficulty */
  lastScoreOneToTen?: number
}

export interface TutorInteractionTurn {
  role: 'user' | 'assistant'
  content: string
}
