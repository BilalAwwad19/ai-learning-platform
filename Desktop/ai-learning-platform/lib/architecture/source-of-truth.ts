/**
 * Canonical module map for maintainers (import from domain modules directly).
 * SOURCE OF TRUTH — DO NOT DUPLICATE LOGIC in UI or parallel helpers.
 */

export {
  isCourseCompleted,
  evaluateCourseCompletion,
  canCompleteCourse,
  enrichCoursesWithCompletion,
  enrichCourseWithCompletion,
} from '@/lib/course-completion'

export {
  generateCertificate,
  getCertificate,
  isCertificateAvailable,
} from '@/lib/certificates'

export {
  LESSON_MASTERY_PASS_THRESHOLD,
  isLessonMasteryPassing,
} from '@/lib/tutor/mastery-constants'

export { flowStepsProgressPercent } from '@/lib/learning-progress-metrics'
