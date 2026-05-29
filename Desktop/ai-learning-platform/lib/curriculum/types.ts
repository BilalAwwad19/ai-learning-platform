import type { ConceptDepthLevel } from '@/lib/key-term-content'
import type { LessonSectionType } from '@/lib/types'

export type ContentBlockKind = 'heading' | 'paragraph' | 'code' | 'bullet'

export interface ContentBlock {
  kind: ContentBlockKind
  /** 1–6 for headings (from # count) */
  level?: number
  text: string
}

export interface ParsedChapter {
  title: string
  /** Legacy string lines for downstream compatibility */
  rawContent: string[]
  blocks: ContentBlock[]
}

export interface ParsedBook {
  chapters: ParsedChapter[]
}

export interface CurriculumSegment {
  title: string
  objective: string
  explanation: string
  examples: string[]
  rawConcepts: string[]
}

export interface ExtractedKeyTerm {
  term: string
  definition: string
  basic_usage: string
  example: string
  depth: ConceptDepthLevel
}

export interface PracticeExercise {
  prompt: string
  concepts: string[]
}

export interface QuizQuestion {
  question: string
  answer: string
  concept: string
}

export interface GeneratedLesson {
  title: string
  objective: string
  explanation: string
  examples: string[]
  keyTerms: ExtractedKeyTerm[]
  practiceExercises: PracticeExercise[]
  practiceMarkdown: string
  quizQuestions: QuizQuestion[]
  quizMarkdown: string
  summary: string
}

export interface ValidationResult {
  ok: boolean
  errors: string[]
  warnings: string[]
}

export interface LessonSectionInsert {
  lesson_id: string
  type: LessonSectionType
  title: string
  content: string
  order: number
}

export interface CurriculumWriteResult {
  lessonId: string
  sectionsWritten: number
  deletedPrevious: number
}

export interface CurriculumGenerateReport {
  success: boolean
  lessonId: string
  validation: ValidationResult
  sectionsWritten?: number
  deletedPrevious?: number
  lessonTitle?: string
  keyTermCount?: number
  quizQuestionCount?: number
  error?: string
}
