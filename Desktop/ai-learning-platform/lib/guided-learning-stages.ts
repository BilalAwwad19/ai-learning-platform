/**
 * Guided learning stage metadata (display only — step order from lesson-guided-flow).
 */
import type { GuidedFlowStep } from '@/lib/lesson-guided-flow'
import type { LessonSectionType } from '@/lib/types'

export type GuidedLearningStage =
  | 'objective'
  | 'explanation'
  | 'key_term'
  | 'example'
  | 'practice'
  | 'quiz'
  | 'summary'

export type GuidedStageConfig = {
  id: GuidedLearningStage
  label: string
  headline: string
  description: string
  borderClass: string
  bgClass: string
  badgeClass: string
  dotClass: string
}

const STAGE_CONFIG: Record<GuidedLearningStage, GuidedStageConfig> = {
  objective: {
    id: 'objective',
    label: 'Objective',
    headline: "What you'll learn",
    description: 'Goals for this lesson',
    borderClass: 'border-sky-500/30',
    bgClass: 'bg-sky-500/5',
    badgeClass: 'bg-sky-500/15 text-sky-800 dark:text-sky-200 border-sky-500/25',
    dotClass: 'bg-sky-500',
  },
  explanation: {
    id: 'explanation',
    label: 'Explanation',
    headline: 'Understand the concept',
    description: 'Core teaching content',
    borderClass: 'border-primary/30',
    bgClass: 'bg-primary/5',
    badgeClass: 'bg-primary/15 text-primary border-primary/25',
    dotClass: 'bg-primary',
  },
  key_term: {
    id: 'key_term',
    label: 'Key concept',
    headline: 'Important terms',
    description: 'Vocabulary and definitions',
    borderClass: 'border-violet-500/30',
    bgClass: 'bg-violet-500/5',
    badgeClass:
      'bg-violet-500/15 text-violet-800 dark:text-violet-200 border-violet-500/25',
    dotClass: 'bg-violet-500',
  },
  example: {
    id: 'example',
    label: 'Example',
    headline: 'Worked example',
    description: 'See it applied step by step',
    borderClass: 'border-amber-500/30',
    bgClass: 'bg-amber-500/5',
    badgeClass:
      'bg-amber-500/15 text-amber-900 dark:text-amber-100 border-amber-500/25',
    dotClass: 'bg-amber-500',
  },
  practice: {
    id: 'practice',
    label: 'Practice',
    headline: 'Guided practice',
    description: 'Apply what you learned',
    borderClass: 'border-emerald-500/30',
    bgClass: 'bg-emerald-500/5',
    badgeClass:
      'bg-emerald-500/15 text-emerald-800 dark:text-emerald-200 border-emerald-500/25',
    dotClass: 'bg-emerald-500',
  },
  quiz: {
    id: 'quiz',
    label: 'Quiz',
    headline: 'Check your understanding',
    description: 'Short assessment',
    borderClass: 'border-orange-500/30',
    bgClass: 'bg-orange-500/5',
    badgeClass:
      'bg-orange-500/15 text-orange-900 dark:text-orange-100 border-orange-500/25',
    dotClass: 'bg-orange-500',
  },
  summary: {
    id: 'summary',
    label: 'Summary',
    headline: 'Lesson recap',
    description: 'Review and wrap up',
    borderClass: 'border-teal-500/30',
    bgClass: 'bg-teal-500/5',
    badgeClass: 'bg-teal-500/15 text-teal-800 dark:text-teal-200 border-teal-500/25',
    dotClass: 'bg-teal-500',
  },
}

export function getGuidedStageConfig(stage: GuidedLearningStage): GuidedStageConfig {
  return STAGE_CONFIG[stage]
}

export function resolveGuidedLearningStage(step: GuidedFlowStep): GuidedLearningStage {
  if (step.kind === 'practice') {
    if (step.section?.type === 'quiz') return 'quiz'
    return 'practice'
  }
  const type = step.section?.type
  if (type && type in STAGE_CONFIG) {
    return type as GuidedLearningStage
  }
  return 'explanation'
}

export function sectionTypeToStage(type: LessonSectionType): GuidedLearningStage | null {
  if (type in STAGE_CONFIG) return type as GuidedLearningStage
  return null
}

export type GuidedStageRailSegment = {
  stage: GuidedLearningStage
  /** Index of the first flow step in this stage segment. */
  firstStepIndex: number
}

/** Ordered unique stages present in this lesson flow (for the stage rail). */
export function buildGuidedStageRail(flowSteps: GuidedFlowStep[]): GuidedStageRailSegment[] {
  const segments: GuidedStageRailSegment[] = []
  const seen = new Set<GuidedLearningStage>()
  flowSteps.forEach((step, index) => {
    const stage = resolveGuidedLearningStage(step)
    if (seen.has(stage)) return
    seen.add(stage)
    segments.push({ stage, firstStepIndex: index })
  })
  return segments
}

export function getActiveRailSegmentIndex(
  segments: GuidedStageRailSegment[],
  currentStepIndex: number,
  flowSteps: GuidedFlowStep[]
): number {
  if (segments.length === 0) return 0
  const currentStage = resolveGuidedLearningStage(
    flowSteps[currentStepIndex] ?? flowSteps[0]
  )
  const idx = segments.findIndex((s) => s.stage === currentStage)
  return idx >= 0 ? idx : 0
}

export function getGuidedStageHeadline(step: GuidedFlowStep): string {
  const stage = resolveGuidedLearningStage(step)
  const config = getGuidedStageConfig(stage)
  if (stage === 'key_term' && step.section?.title?.trim()) {
    return step.section.title.trim()
  }
  if ((stage === 'practice' || stage === 'quiz') && step.label.trim()) {
    return step.label.trim()
  }
  return config.headline
}

export function getGuidedFlowPhaseLabelForStep(step: GuidedFlowStep): string {
  return getGuidedStageConfig(resolveGuidedLearningStage(step)).label
}
