import type { SupabaseClient } from '@supabase/supabase-js'
import { fetchEnrolledCoursesWithCurriculum } from '@/lib/enrollments'
import type {
  Achievement,
  CourseWithModules,
  UserStats,
} from '@/lib/types'

export interface WeeklyActivityDay {
  day: string
  count: number
}

export interface ProgressDashboardData {
  courses: CourseWithModules[]
  stats: UserStats
  weeklyActivity: WeeklyActivityDay[]
  achievements: Achievement[]
  totalLessonsCompleted: number
}

type ProgressRow = {
  lesson_id: string
  completed: boolean
  completed_at: string | null
}

function calculateStreak(completedDates: Date[]): {
  current: number
  longest: number
} {
  if (completedDates.length === 0) {
    return { current: 0, longest: 0 }
  }

  const uniqueDays = [
    ...new Set(completedDates.map((d) => d.toDateString())),
  ]
    .map((d) => {
      const date = new Date(d)
      date.setHours(0, 0, 0, 0)
      return date
    })
    .sort((a, b) => b.getTime() - a.getTime())

  const today = new Date()
  today.setHours(0, 0, 0, 0)

  const mostRecent = uniqueDays[0]
  const daysSinceMostRecent = Math.floor(
    (today.getTime() - mostRecent.getTime()) / (1000 * 60 * 60 * 24)
  )

  let currentStreak = 0
  if (daysSinceMostRecent <= 1) {
    currentStreak = 1
    for (let i = 1; i < uniqueDays.length; i++) {
      const diff = Math.floor(
        (uniqueDays[i - 1].getTime() - uniqueDays[i].getTime()) /
          (1000 * 60 * 60 * 24)
      )
      if (diff === 1) {
        currentStreak++
      } else {
        break
      }
    }
  }

  let longestStreak = 0
  let tempStreak = 1
  for (let i = 1; i < uniqueDays.length; i++) {
    const diff = Math.floor(
      (uniqueDays[i - 1].getTime() - uniqueDays[i].getTime()) /
        (1000 * 60 * 60 * 24)
    )
    if (diff === 1) {
      tempStreak++
    } else {
      longestStreak = Math.max(longestStreak, tempStreak)
      tempStreak = 1
    }
  }
  longestStreak = Math.max(longestStreak, tempStreak, currentStreak)

  return { current: currentStreak, longest: longestStreak }
}

function buildWeeklyActivity(rows: ProgressRow[]): WeeklyActivityDay[] {
  const labels = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
  const now = new Date()
  const activity: WeeklyActivityDay[] = []

  for (let offset = 6; offset >= 0; offset--) {
    const date = new Date(now)
    date.setDate(now.getDate() - offset)
    date.setHours(0, 0, 0, 0)

    const nextDay = new Date(date)
    nextDay.setDate(date.getDate() + 1)

    const count = rows.filter((row) => {
      if (!row.completed || !row.completed_at) return false
      const completedAt = new Date(row.completed_at)
      return completedAt >= date && completedAt < nextDay
    }).length

    activity.push({
      day: labels[date.getDay()],
      count,
    })
  }

  return activity
}

function buildAchievements(
  stats: UserStats,
  totalLessonsCompleted: number
): Achievement[] {
  const now = new Date().toISOString()

  return [
    {
      id: 'first-lesson',
      title: 'First Step',
      description: 'Complete your first lesson',
      earned: totalLessonsCompleted >= 1,
      earned_at: totalLessonsCompleted >= 1 ? now : null,
    },
    {
      id: 'five-lessons',
      title: 'On a Roll',
      description: 'Complete 5 lessons',
      earned: totalLessonsCompleted >= 5,
      earned_at: totalLessonsCompleted >= 5 ? now : null,
    },
    {
      id: 'course-complete',
      title: 'Course Finisher',
      description: 'Complete an entire course',
      earned: stats.completed_courses >= 1,
      earned_at: stats.completed_courses >= 1 ? now : null,
    },
    {
      id: 'weekly-learner',
      title: 'Weekly Learner',
      description: 'Complete 3 lessons this week',
      earned: stats.lessons_completed_this_week >= 3,
      earned_at: stats.lessons_completed_this_week >= 3 ? now : null,
    },
  ]
}

function buildStatsFromCourses(
  courses: CourseWithModules[],
  progressRows: ProgressRow[]
): { stats: UserStats; totalLessonsCompleted: number } {
  const completedRows = progressRows.filter((row) => row.completed)
  const totalLessonsCompleted = courses.reduce(
    (sum, course) => sum + (course.completed_lessons ?? 0),
    0
  )

  const oneWeekAgo = new Date()
  oneWeekAgo.setDate(oneWeekAgo.getDate() - 7)

  const lessonsThisWeek = completedRows.filter(
    (row) => row.completed_at && new Date(row.completed_at) > oneWeekAgo
  ).length

  const completedDates = completedRows
    .map((row) => (row.completed_at ? new Date(row.completed_at) : null))
    .filter((date): date is Date => date !== null)

  const streak = calculateStreak(completedDates)

  const completedCourses = courses.filter(
    (c) => c.is_course_complete === true
  ).length
  const inProgressCourses = courses.filter((c) => {
    const lessonPct = c.lesson_progress ?? c.progress ?? 0
    return !c.is_course_complete && lessonPct > 0
  }).length

  return {
    totalLessonsCompleted,
    stats: {
      total_courses: courses.length,
      completed_courses: completedCourses,
      in_progress_courses: inProgressCourses,
      total_hours_learned: Math.round(totalLessonsCompleted * 0.25),
      current_streak: streak.current,
      longest_streak: streak.longest,
      lessons_completed_this_week: lessonsThisWeek,
      average_quiz_score: 0,
    },
  }
}

export async function fetchProgressDashboard(
  supabase: SupabaseClient,
  userId: string
): Promise<ProgressDashboardData> {
  const courses = await fetchEnrolledCoursesWithCurriculum(supabase, userId)

  const { data: progressRows, error } = await supabase
    .from('lesson_progress')
    .select('lesson_id, completed, completed_at')
    .eq('user_id', userId)

  if (error) {
    console.error('[progress-dashboard] failed to fetch lesson_progress:', {
      userId,
      code: error.code,
      message: error.message,
    })
  }

  const rows: ProgressRow[] = progressRows ?? []
  const { stats, totalLessonsCompleted } = buildStatsFromCourses(courses, rows)
  const weeklyActivity = buildWeeklyActivity(rows)
  const achievements = buildAchievements(stats, totalLessonsCompleted)

  return {
    courses,
    stats,
    weeklyActivity,
    achievements,
    totalLessonsCompleted,
  }
}
