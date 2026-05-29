import { normalizeLessonDifficulty } from '@/lib/key-term-content'
import { Code, FileText, Play, type LucideIcon } from 'lucide-react'
import type { LessonDifficulty } from '@/lib/types'

export type LessonType = 'video' | 'reading' | 'exercise'

export const DEFAULT_LESSON_TYPE: LessonType = 'reading'
export const DEFAULT_LESSON_DURATION = '5 min'

const LESSON_TYPE_ICONS: Record<LessonType, LucideIcon> = {
  video: Play,
  reading: FileText,
  exercise: Code,
}

export function normalizeLessonType(value: unknown): LessonType {
  if (value === 'video' || value === 'reading' || value === 'exercise') {
    return value
  }
  return DEFAULT_LESSON_TYPE
}

export function normalizeLessonDuration(value: unknown): string {
  if (typeof value === 'string' && value.trim()) {
    return value.trim()
  }
  return DEFAULT_LESSON_DURATION
}

export function normalizeLessonFields(lesson: {
  type?: unknown
  duration?: unknown
  lesson_difficulty?: unknown
}): { type: LessonType; duration: string; lesson_difficulty: LessonDifficulty } {
  return {
    type: normalizeLessonType(lesson.type),
    duration: normalizeLessonDuration(lesson.duration),
    lesson_difficulty: normalizeLessonDifficulty(lesson.lesson_difficulty),
  }
}

export function getLessonTypeIcon(type: unknown): LucideIcon {
  return LESSON_TYPE_ICONS[normalizeLessonType(type)]
}

export function formatLessonDuration(duration: unknown): string {
  return normalizeLessonDuration(duration)
}
