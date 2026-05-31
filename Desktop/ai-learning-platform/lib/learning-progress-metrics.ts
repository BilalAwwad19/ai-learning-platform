/**
 * Guided flow index progress (display only — not course completion).
 * SOURCE OF TRUTH for course %: lib/course-completion.ts enrichCoursesWithCompletion().
 */

export function countCompletedFlowSteps(args: {
  completedThroughIndex: number
  currentIndex: number
  totalSteps: number
}): number {
  const { completedThroughIndex, currentIndex, totalSteps } = args
  if (totalSteps <= 0) return 0
  const finished = Math.max(completedThroughIndex + 1, currentIndex)
  return Math.min(totalSteps, Math.max(1, finished))
}

export function flowStepsProgressPercent(args: {
  completedThroughIndex: number
  currentIndex: number
  totalSteps: number
}): number {
  if (args.totalSteps <= 0) return 0
  const completed = countCompletedFlowSteps(args)
  return Math.round((completed / args.totalSteps) * 100)
}

export function courseProgressPercent(
  completedLessons: number,
  totalLessons: number
): number | null {
  if (totalLessons <= 0) return null
  return Math.round((completedLessons / totalLessons) * 100)
}
