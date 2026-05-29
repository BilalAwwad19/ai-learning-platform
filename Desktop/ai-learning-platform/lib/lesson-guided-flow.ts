/**
 * Canonical guided lesson session: one ordered step list for the lesson UI.
 */
import { getGuidedFlowPhaseLabelForStep } from '@/lib/guided-learning-stages'
import { normalizeLessonSectionsPipeline, sectionHasBody } from '@/lib/lesson-sections'
import type { TutorLessonPlanStep } from '@/lib/ai-tutor/types'
import type { LessonSection, LessonSectionType } from '@/lib/types'

export type GuidedFlowStepKind = 'teach' | 'practice'

export type GuidedFlowStep = {
  id: string
  kind: GuidedFlowStepKind
  label: string
  section?: LessonSection
  tutorStep?: TutorLessonPlanStep
  tutorStepIndex?: number
}

const TEACHING_TYPES: LessonSectionType[] = [
  'objective',
  'explanation',
  'key_term',
  'example',
  'summary',
]

function stepLabel(section: LessonSection): string {
  switch (section.type) {
    case 'objective':
      return "What you'll learn"
    case 'explanation':
      return 'Explanation'
    case 'key_term':
      return section.title.trim() || 'Key concept'
    case 'example':
      return 'Worked example'
    case 'practice':
      return section.title.trim() || 'Practice'
    case 'quiz':
      return section.title.trim() || 'Quiz'
    case 'summary':
      return 'Summary'
    default:
      return section.title.trim() || section.type
  }
}

export function buildGuidedLessonFlowSteps(args: {
  sections: LessonSection[]
  tutorSteps: TutorLessonPlanStep[]
  guidedHasContent: boolean
}): GuidedFlowStep[] {
  const pipeline = normalizeLessonSectionsPipeline(args.sections)
  const steps: GuidedFlowStep[] = []

  const pushTeaching = (type: LessonSectionType) => {
    for (const section of pipeline) {
      if (section.type !== type || !sectionHasBody(section)) continue
      steps.push({
        id: `teach-${section.id}`,
        kind: 'teach',
        label: stepLabel(section),
        section,
      })
    }
  }

  pushTeaching('objective')
  pushTeaching('explanation')
  pushTeaching('key_term')
  pushTeaching('example')

  const practiceSections = pipeline.filter(
    (s) => (s.type === 'practice' || s.type === 'quiz') && sectionHasBody(s)
  )

  if (args.guidedHasContent && args.tutorSteps.length > 0) {
    args.tutorSteps.forEach((tutorStep, index) => {
      const linked = practiceSections.find((s) => s.id === tutorStep.sectionId)
      steps.push({
        id: `practice-tutor-${tutorStep.stepNumber}`,
        kind: 'practice',
        label: tutorStep.title.trim() || (linked ? stepLabel(linked) : 'Practice'),
        section: linked,
        tutorStep,
        tutorStepIndex: index,
      })
    })
  } else {
    for (const section of practiceSections) {
      steps.push({
        id: `teach-practice-${section.id}`,
        kind: 'teach',
        label: stepLabel(section),
        section,
      })
    }
  }

  pushTeaching('summary')

  return steps
}

export function getGuidedFlowPhaseLabel(step: GuidedFlowStep): string {
  return getGuidedFlowPhaseLabelForStep(step)
}
