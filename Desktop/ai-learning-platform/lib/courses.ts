import { createClient } from '@/lib/supabase/client'
import type { SupabaseClient } from '@supabase/supabase-js'
import { getFinalProjectLessonId } from '@/lib/final-project-detection'
import { normalizeLessonFields } from '@/lib/lesson-display'
import { resolveCourseId } from '@/lib/routes'
import type {
  Course,
  Module,
  Lesson,
  CourseWithModules,
  ModuleWithLessons,
  LessonWithProgress,
} from '@/lib/types'

export const COURSE_CURRICULUM_SELECT = `
  *,
  modules (
    *,
    lessons (*)
  )
`

type RawModule = Module & { lessons?: Lesson[] }
type RawCourse = Course & { modules?: RawModule[] }

function safeString(value: unknown, fallback: string): string {
  return typeof value === 'string' && value.trim() ? value.trim() : fallback
}

function safeNumber(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

function normalizeCourse(course: Course): Course {
  const id = resolveCourseId(course) ?? safeString(course.id, '')

  return {
    ...course,
    id,
    title: safeString(course.title, 'Untitled course'),
    description: safeString(course.description, ''),
    instructor: safeString(course.instructor, ''),
    duration: safeString(course.duration, 'Self-paced'),
    level:
      course.level === 'Beginner' ||
      course.level === 'Intermediate' ||
      course.level === 'Advanced'
        ? course.level
        : 'Beginner',
    image_url: course.image_url ?? null,
    is_published: Boolean(course.is_published),
  }
}

function normalizeModule(module: RawModule): RawModule {
  return {
    ...module,
    title: safeString(module.title, 'Untitled module'),
    order_index: safeNumber(module.order_index),
    lessons: Array.isArray(module.lessons) ? module.lessons.filter(Boolean) : [],
  }
}

function sortByOrderIndex<T extends { order_index?: number }>(items: T[]): T[] {
  return [...items].sort(
    (a, b) => safeNumber(a.order_index) - safeNumber(b.order_index)
  )
}

export function buildCourseWithModules(
  course: Course,
  rawModules: RawModule[],
  progressMap: Map<string, boolean> = new Map()
): CourseWithModules {
  const modules: ModuleWithLessons[] = sortByOrderIndex(
    rawModules.filter(Boolean).map(normalizeModule)
  ).map((module) => ({
    ...module,
    lessons: sortByOrderIndex(module.lessons ?? []).map(
      (lesson): LessonWithProgress => ({
        ...lesson,
        title: safeString(lesson.title, 'Untitled lesson'),
        order_index: safeNumber(lesson.order_index),
        ...normalizeLessonFields(lesson),
        completed: progressMap.get(lesson.id) ?? false,
      })
    ),
  }))

  const courseWithModules: CourseWithModules = {
    ...normalizeCourse(course),
    modules,
    total_lessons: 0,
    completed_lessons: 0,
    progress: 0,
  }

  const finalProjectLessonId = getFinalProjectLessonId(courseWithModules)
  const countableLessons = modules.flatMap((m) => m.lessons).filter(
    (lesson) => !finalProjectLessonId || lesson.id !== finalProjectLessonId
  )
  const totalLessons = countableLessons.length
  const completedLessons = countableLessons.filter((l) => l.completed).length

  return {
    ...courseWithModules,
    total_lessons: totalLessons,
    completed_lessons: completedLessons,
    progress:
      totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0,
  }
}

export function buildCourseWithModulesFromRows(
  course: Course,
  modules: Module[],
  lessons: Lesson[],
  progressMap: Map<string, boolean> = new Map()
): CourseWithModules {
  const nestedModules: RawModule[] = sortByOrderIndex(modules).map((module) => ({
    ...module,
    lessons: sortByOrderIndex(
      lessons.filter((lesson) => lesson.module_id === module.id)
    ),
  }))

  return buildCourseWithModules(course, nestedModules, progressMap)
}

export async function fetchLessonProgressMap(
  supabase: SupabaseClient,
  userId: string
): Promise<Map<string, boolean>> {
  const { data: progress, error } = await supabase
    .from('lesson_progress')
    .select('lesson_id, completed')
    .eq('user_id', userId)

  if (error) {
    console.error('Error fetching lesson progress:', error)
    return new Map()
  }

  return new Map(
    progress?.map((p) => [p.lesson_id, Boolean(p.completed)]) ?? []
  )
}

function curriculumQuery(supabase: SupabaseClient) {
  return supabase
    .from('courses')
    .select(COURSE_CURRICULUM_SELECT)
    .order('order_index', { foreignTable: 'modules', ascending: true })
    .order('order_index', { foreignTable: 'modules.lessons', ascending: true })
}

export async function fetchCoursesWithCurriculum(
  supabase: SupabaseClient,
  options?: { userId?: string }
): Promise<CourseWithModules[]> {
  const { data: courses, error } = await curriculumQuery(supabase).order(
    'created_at',
    { ascending: false }
  )

  if (error) {
    console.error('[fetchCoursesWithCurriculum] error:', error.message, error)
    return []
  }

  const progressMap = options?.userId
    ? await fetchLessonProgressMap(supabase, options.userId)
    : new Map<string, boolean>()

  return (courses as RawCourse[] | null)?.map((course) =>
    buildCourseWithModules(course, course.modules ?? [], progressMap)
  ) ?? []
}

const ADMIN_CURRICULUM_LESSON_SELECT =
  'id, module_id, title, order_index, type, duration, lesson_difficulty, created_at'

/** Admin curriculum editor: metadata only (no lesson body / sections payload). */
export async function fetchCourseWithCurriculumForAdmin(
  supabase: SupabaseClient,
  courseId: string
): Promise<CourseWithModules | null> {
  const { data: course, error: courseError } = await supabase
    .from('courses')
    .select('*')
    .eq('id', courseId)
    .maybeSingle()

  if (courseError) {
    console.error(
      '[fetchCourseWithCurriculumForAdmin] course error:',
      courseError.message,
      { courseId }
    )
    return null
  }

  if (!course) {
    return null
  }

  const { data: modules, error: modulesError } = await supabase
    .from('modules')
    .select('id, course_id, title, order_index, created_at, updated_at')
    .eq('course_id', courseId)
    .order('order_index', { ascending: true })

  if (modulesError) {
    console.error(
      '[fetchCourseWithCurriculumForAdmin] modules error:',
      modulesError.message,
      { courseId }
    )
  }

  const moduleIds = (modules ?? []).map((m) => m.id)
  let lessons: Lesson[] = []

  if (moduleIds.length > 0) {
    const { data: lessonRows, error: lessonsError } = await supabase
      .from('lessons')
      .select(ADMIN_CURRICULUM_LESSON_SELECT)
      .in('module_id', moduleIds)
      .order('order_index', { ascending: true })

    if (lessonsError) {
      console.error(
        '[fetchCourseWithCurriculumForAdmin] lessons error:',
        lessonsError.message,
        { courseId, moduleIds }
      )
    } else {
      lessons = (lessonRows ?? []) as Lesson[]
    }
  }

  return buildCourseWithModulesFromRows(course, modules ?? [], lessons)
}

export async function fetchCourseWithCurriculum(
  supabase: SupabaseClient,
  courseId: string,
  options?: { userId?: string }
): Promise<CourseWithModules | null> {
  const { data: course, error: courseError } = await supabase
    .from('courses')
    .select('*')
    .eq('id', courseId)
    .maybeSingle()

  if (courseError) {
    console.error('[fetchCourseWithCurriculum] course error:', courseError.message, {
      courseId,
    })
    return null
  }

  if (!course) {
    return null
  }

  const { data: modules, error: modulesError } = await supabase
    .from('modules')
    .select('*')
    .eq('course_id', courseId)
    .order('order_index', { ascending: true })

  if (modulesError) {
    console.error('[fetchCourseWithCurriculum] modules error:', modulesError.message, {
      courseId,
    })
  }

  const moduleIds = (modules ?? []).map((m) => m.id)
  let lessons: Lesson[] = []

  if (moduleIds.length > 0) {
    const { data: lessonRows, error: lessonsError } = await supabase
      .from('lessons')
      .select('*')
      .in('module_id', moduleIds)
      .order('order_index', { ascending: true })

    if (lessonsError) {
      console.error('[fetchCourseWithCurriculum] lessons error:', lessonsError.message, {
        courseId,
        moduleIds,
      })
    } else {
      lessons = lessonRows ?? []
    }
  }

  const progressMap = options?.userId
    ? await fetchLessonProgressMap(supabase, options.userId)
    : new Map<string, boolean>()

  return buildCourseWithModulesFromRows(course, modules ?? [], lessons, progressMap)
}

export async function lessonBelongsToCourse(
  supabase: SupabaseClient,
  lesson: Pick<Lesson, 'module_id'>,
  courseId: string
): Promise<boolean> {
  const { data: module, error } = await supabase
    .from('modules')
    .select('course_id')
    .eq('id', lesson.module_id)
    .single()

  if (error || !module) {
    return false
  }

  return module.course_id === courseId
}

export function findLessonInCourse(
  course: CourseWithModules,
  lessonId: string
): LessonWithProgress | null {
  const modules = Array.isArray(course.modules) ? course.modules : []
  for (const courseModule of modules) {
    const lessons = Array.isArray(courseModule.lessons) ? courseModule.lessons : []
    const lesson = lessons.find((l) => l.id === lessonId)
    if (lesson) return lesson
  }
  return null
}

// Fetch all courses (without progress - for non-authenticated views)
export async function getAllCourses(): Promise<Course[]> {
  const supabase = createClient()

  const { data, error } = await supabase
    .from('courses')
    .select('*')
    .order('created_at', { ascending: false })

  if (error) {
    console.error('Error fetching courses:', error)
    return []
  }

  return data || []
}

// Fetch courses with user progress
export async function getCoursesWithProgress(
  userId: string
): Promise<CourseWithModules[]> {
  const supabase = createClient()
  return fetchCoursesWithCurriculum(supabase, { userId })
}

// Fetch a single course with modules and lessons
export async function getCourseById(
  courseId: string,
  userId?: string
): Promise<CourseWithModules | null> {
  const supabase = createClient()
  return fetchCourseWithCurriculum(supabase, courseId, { userId })
}

export async function fetchLessonById(
  supabase: SupabaseClient,
  lessonId: string
): Promise<Lesson | null> {
  const { data, error } = await supabase
    .from('lessons')
    .select('*')
    .eq('id', lessonId)
    .single()

  if (error) {
    console.error('Error fetching lesson:', error)
    return null
  }

  return data
}

// Fetch a single lesson with its content
export async function getLessonById(lessonId: string): Promise<Lesson | null> {
  return fetchLessonById(createClient(), lessonId)
}

// Get module by lesson ID (useful for navigation)
export async function getModuleByLessonId(
  lessonId: string
): Promise<Module | null> {
  const supabase = createClient()

  const { data: lesson, error } = await supabase
    .from('lessons')
    .select('module_id')
    .eq('id', lessonId)
    .single()

  if (error) {
    console.error('Error fetching lesson module:', error)
    return null
  }

  const { data: module, error: moduleError } = await supabase
    .from('modules')
    .select('*')
    .eq('id', lesson.module_id)
    .single()

  if (moduleError) {
    console.error('Error fetching module:', moduleError)
    return null
  }

  return module
}
