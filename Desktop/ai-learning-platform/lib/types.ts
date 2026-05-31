// ============================================
// DATABASE TYPES - Matches Supabase Schema
// ============================================

export type UserRole = 'student' | 'admin'

export interface User {
  id: string
  email: string
  full_name: string | null
  avatar_url: string | null
  role?: UserRole
  created_at: string
  updated_at: string
}

export interface AccountSettings {
  id: string
  email: string
  full_name: string | null
  avatar_url: string | null
  role: UserRole
}

export interface Course {
  id: string
  title: string
  description: string
  instructor: string
  image_url: string | null
  duration: string
  level: 'Beginner' | 'Intermediate' | 'Advanced'
  is_published: boolean
  created_at: string
  updated_at: string
}

export interface Module {
  id: string
  course_id: string
  title: string
  order_index: number
  created_at: string
  updated_at: string
}

export type LessonType = 'video' | 'reading' | 'exercise'

export type LessonDifficulty = 'basic' | 'intermediate' | 'advanced'

export type LessonSectionType =
  | 'objective'
  | 'explanation'
  | 'example'
  | 'key_term'
  | 'practice'
  | 'quiz'
  | 'summary'

export interface LessonSection {
  id: string
  lesson_id: string
  type: LessonSectionType
  title: string
  content: string
  order: number
  created_at?: string
  updated_at?: string
}

export interface Lesson {
  id: string
  module_id: string
  title: string
  /** @deprecated Use lesson_sections. Kept only for legacy DB rows / admin migration. */
  content?: string
  /** May be absent on older Supabase rows until migration is applied */
  duration?: string | null
  /** May be absent on older Supabase rows until migration is applied */
  type?: LessonType | string | null
  order_index: number
  /** Global cap for guided practice / tutor question difficulty */
  lesson_difficulty?: LessonDifficulty | null
  created_at: string
  updated_at?: string
}

export interface UserProgress {
  id: string
  user_id: string
  lesson_id: string
  completed: boolean
  completed_at: string | null
  created_at: string
  updated_at: string
}

export interface ChatMessage {
  id: string
  user_id: string
  lesson_id: string
  role: 'user' | 'assistant'
  content: string
  created_at: string
}

// ============================================
// DERIVED/COMPUTED TYPES - For UI Components
// ============================================

export interface LessonWithProgress extends Lesson {
  type: LessonType
  duration: string
  completed: boolean
}

export interface ModuleWithLessons extends Module {
  lessons: LessonWithProgress[]
}

export interface CourseCompletionStatus {
  canComplete: boolean
  /** True when lessons, final project (if required), and sequence rules are satisfied. */
  isCourseCompleted: boolean
  allLessonsCompleted: boolean
  finalProjectRequired: boolean
  finalProjectSubmitted: boolean
  finalProjectReviewed: boolean
  finalProjectPassed: boolean
  finalProjectGrade: number | null
  /** Overall progress toward completion (lessons + final project milestones). */
  completionPercentage: number
  previousCourseCompleted: boolean
  previousCourseId: string | null
  previousCourseTitle: string | null
  sequenceApplies: boolean
  completedLessons: number
  totalLessons: number
  message: string | null
}

export interface CourseWithModules extends Course {
  modules: ModuleWithLessons[]
  total_lessons: number
  completed_lessons: number
  /** 100 only when all completion rules pass; otherwise lesson completion %. */
  progress: number
  /** Lesson-only completion percentage (0–100). */
  lesson_progress?: number
  /** True when lessons, final project, and sequence rules are satisfied. */
  is_course_complete?: boolean
  completion?: CourseCompletionStatus
}

export interface UserStats {
  total_courses: number
  completed_courses: number
  in_progress_courses: number
  total_hours_learned: number
  current_streak: number
  longest_streak: number
  lessons_completed_this_week: number
  average_quiz_score: number
}

export interface Achievement {
  id: string
  title: string
  description: string
  earned: boolean
  earned_at: string | null
}

// ============================================
// API REQUEST/RESPONSE TYPES
// ============================================

export interface ChatRequest {
  lesson_id: string
  message: string
  lesson_content?: string
  context?: LessonChatContext
  conversation_history?: Pick<ChatMessage, 'role' | 'content'>[]
}

export interface ChatResponse {
  message: ChatMessage
  error?: string
}

export interface LessonChatContext {
  course_title?: string
  module_title?: string
  lesson_title?: string
  lesson_content?: string
  /** From explanation, example, and key_term sections — chat must not introduce other Python terms */
  allowed_concepts?: string[]
  /** Effective depth per term (after lesson cap) */
  concept_depths?: Record<string, 'basic' | 'intermediate' | 'advanced'>
  lesson_difficulty?: LessonDifficulty
  progress?: {
    completed_lessons: number
    total_lessons: number
    course_progress: number
    current_lesson_completed: boolean
  }
}

export interface AuthResponse {
  user: User | null
  error?: string
}

export type ProjectSubmissionStatus =
  | 'submitted'
  | 'pending'
  | 'reviewed'
  | 'approved'
  | 'rejected'

/** Course-page final project brief (table row and/or detected curriculum lesson). */
export interface FinalProjectBrief {
  course_id: string
  title: string
  description: string
  instructions: string
  /** @deprecated Backward compatibility for older rows. */
  requirements?: string
  /** Curriculum lesson supplying `description` when not using `course_final_projects`. */
  lesson_id?: string
}

/** @deprecated Use FinalProjectBrief */
export type CourseFinalProject = FinalProjectBrief

export interface ProjectSubmission {
  id: string
  user_id: string
  course_id: string
  title: string
  description: string
  file_url: string
  status: ProjectSubmissionStatus
  feedback: string | null
  grade: number | null
  created_at: string
}

export interface ProjectSubmissionWithStudent extends ProjectSubmission {
  student_name: string | null
  student_email: string | null
}

export interface Certificate {
  id: string
  user_id: string
  course_id: string
  grade: number | null
  created_at: string
}
