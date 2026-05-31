import type {
  CourseWithModules,
  Lesson,
  LessonWithProgress,
  Module,
  ModuleWithLessons,
} from '@/lib/types'

export type FinalProjectLessonMatch = {
  lesson: LessonWithProgress
  module: ModuleWithLessons
  /** Higher = stronger signal (title match wins over capstone heuristics). */
  priority: number
}

const FINAL_PROJECT_TITLE = /final\s*project/i

function safeOrderIndex(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0
}

export function titleIndicatesFinalProject(title: unknown): boolean {
  return typeof title === 'string' && FINAL_PROJECT_TITLE.test(title.trim())
}

/** Raw DB type before `normalizeLessonType` maps unknown values to `reading`. */
export function rawLessonTypeIsFinalProject(lesson: Pick<Lesson, 'type'>): boolean {
  const type = lesson.type
  return type === 'final_project' || type === 'final-project'
}

/** Optional module flags / titles used as final-project markers (no schema change required). */
export function moduleHasFinalProjectMarker(module: Module): boolean {
  const record = module as Module & Record<string, unknown>
  if (
    record.is_final_project === true ||
    record.final_project === true ||
    record.has_final_project === true
  ) {
    return true
  }
  return titleIndicatesFinalProject(module.title)
}

export function isLastLessonInModule(
  lesson: Pick<Lesson, 'order_index'>,
  moduleLessons: Pick<Lesson, 'order_index'>[]
): boolean {
  if (moduleLessons.length === 0) return false
  const maxOrder = Math.max(
    ...moduleLessons.map((l) => safeOrderIndex(l.order_index))
  )
  return safeOrderIndex(lesson.order_index) === maxOrder
}

function isLastModuleInCourse(
  modules: Module[],
  moduleId: string
): boolean {
  if (modules.length === 0) return false
  const sorted = [...modules].sort(
    (a, b) => safeOrderIndex(a.order_index) - safeOrderIndex(b.order_index)
  )
  return sorted[sorted.length - 1]?.id === moduleId
}

/**
 * Whether a lesson should be treated as the course final project (not a regular lesson).
 */
export function isFinalProjectLesson(
  lesson: Lesson,
  moduleLessons: Lesson[],
  module: Module,
  allModules: Module[]
): boolean {
  if (titleIndicatesFinalProject(lesson.title)) return true
  if (rawLessonTypeIsFinalProject(lesson)) return true

  const lastInModule = isLastLessonInModule(lesson, moduleLessons)

  if (moduleHasFinalProjectMarker(module) && lastInModule) return true

  if (lastInModule && isLastModuleInCourse(allModules, module.id)) {
    return true
  }

  return false
}

function matchPriority(
  lesson: Lesson,
  module: Module,
  moduleLessons: Lesson[],
  allModules: Module[]
): number {
  if (titleIndicatesFinalProject(lesson.title)) return 4
  if (rawLessonTypeIsFinalProject(lesson)) return 3
  if (
    moduleHasFinalProjectMarker(module) &&
    isLastLessonInModule(lesson, moduleLessons)
  ) {
    return 2
  }
  if (
    isLastLessonInModule(lesson, moduleLessons) &&
    isLastModuleInCourse(allModules, module.id)
  ) {
    return 1
  }
  return 0
}

/** Pick the single final-project lesson for a course, if any. */
export function detectFinalProjectFromCourse(
  course: CourseWithModules
): FinalProjectLessonMatch | null {
  const modules = [...(course.modules ?? [])].sort(
    (a, b) => safeOrderIndex(a.order_index) - safeOrderIndex(b.order_index)
  )

  const candidates: FinalProjectLessonMatch[] = []

  for (const courseModule of modules) {
    const lessons = [...(courseModule.lessons ?? [])]
    for (const lesson of lessons) {
      if (!isFinalProjectLesson(lesson, lessons, courseModule, modules)) {
        continue
      }
      candidates.push({
        lesson,
        module: courseModule,
        priority: matchPriority(lesson, courseModule, lessons, modules),
      })
    }
  }

  if (candidates.length === 0) return null

  candidates.sort((a, b) => {
    if (b.priority !== a.priority) return b.priority - a.priority
    const moduleOrder =
      safeOrderIndex(b.module.order_index) - safeOrderIndex(a.module.order_index)
    if (moduleOrder !== 0) return moduleOrder
    return (
      safeOrderIndex(b.lesson.order_index) - safeOrderIndex(a.lesson.order_index)
    )
  })

  return candidates[0] ?? null
}

export function getFinalProjectLessonId(
  course: CourseWithModules
): string | null {
  return detectFinalProjectFromCourse(course)?.lesson.id ?? null
}
