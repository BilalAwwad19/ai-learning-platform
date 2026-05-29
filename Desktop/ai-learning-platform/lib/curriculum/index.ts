export type {
  ContentBlock,
  ContentBlockKind,
  CurriculumGenerateReport,
  CurriculumSegment,
  CurriculumWriteResult,
  ExtractedKeyTerm,
  GeneratedLesson,
  LessonSectionInsert,
  ParsedBook,
  ParsedChapter,
  PracticeExercise,
  QuizQuestion,
  ValidationResult,
} from '@/lib/curriculum/types'

export { parseBook, blocksToPlainText } from '@/lib/curriculum/parser'
export {
  segmentIntoCurriculum,
  mergeSegments,
  segmentFromRawText,
} from '@/lib/curriculum/segmenter'
export {
  extractKeyTerms,
  extractKeyTermsFromSegment,
} from '@/lib/curriculum/key-term-extractor'
export {
  generatePractice,
  practiceExercisesToMarkdown,
} from '@/lib/curriculum/practice-generator'
export {
  generateQuiz,
  quizQuestionsToMarkdown,
} from '@/lib/curriculum/quiz-generator'
export {
  validateLesson,
  CurriculumValidationError,
} from '@/lib/curriculum/validator'
export {
  generateLessonFromBook,
  generateLessonFromBookWithReport,
} from '@/lib/curriculum/builder'
export {
  writeLessonToSupabase,
  lessonToSectionRows,
} from '@/lib/curriculum/supabase-writer'
export {
  detectConceptCandidates,
  findUnknownTermsInText,
  textMentionsTerm,
} from '@/lib/curriculum/concept-detector'
export {
  auditLessons,
  detectMissingSections,
  fetchLessonAuditContext,
} from '@/lib/curriculum/audit-lessons'
export {
  backfillAllLessons,
  generateMissingLessonSections,
} from '@/lib/curriculum/backfill-lessons'
