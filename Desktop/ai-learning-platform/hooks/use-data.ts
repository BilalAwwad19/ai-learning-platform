'use client'

import useSWR, { mutate } from 'swr'
import { createClient } from '@/lib/supabase/client'
import {
  fetchCoursesWithCurriculum,
  fetchCourseWithCurriculum,
} from '@/lib/courses'
import { fetchAccountSettings } from '@/lib/profiles'
import type {
  AccountSettings,
  CourseWithModules,
  UserStats,
  ChatMessage,
  User,
} from '@/lib/types'

const emptyUserStats: UserStats = {
  total_courses: 0,
  completed_courses: 0,
  in_progress_courses: 0,
  total_hours_learned: 0,
  current_streak: 0,
  longest_streak: 0,
  lessons_completed_this_week: 0,
  average_quiz_score: 0,
}

// ============================================
// AUTH HOOKS
// ============================================

export function useUser() {
  return useSWR<User | null>('user', async () => {
    const supabase = createClient()
    const { data: account } = await fetchAccountSettings(supabase)

    if (!account) return null

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return null

    return {
      id: account.id,
      email: account.email,
      full_name: account.full_name,
      avatar_url:
        account.avatar_url ??
        (typeof user.user_metadata?.avatar_url === 'string'
          ? user.user_metadata.avatar_url
          : null),
      role: account.role,
      created_at: user.created_at,
      updated_at: user.updated_at || user.created_at,
    }
  }, {
    fallbackData: null,
    revalidateOnFocus: false,
  })
}

export function useAccountSettings() {
  return useSWR<AccountSettings | null>(
    'account-settings',
    async () => {
      const supabase = createClient()
      const { data, error } = await fetchAccountSettings(supabase)
      if (error) throw new Error(error)
      return data
    },
    {
      fallbackData: null,
      revalidateOnFocus: false,
    }
  )
}

/** Sync navbar and settings after avatar upload/remove without a full refresh. */
export function patchAccountAvatarCache(avatarUrl: string | null) {
  mutate(
    'account-settings',
    (current: AccountSettings | null | undefined) =>
      current ? { ...current, avatar_url: avatarUrl } : current,
    { revalidate: false }
  )
  mutate(
    'user',
    (current: User | null | undefined) =>
      current ? { ...current, avatar_url: avatarUrl } : current,
    { revalidate: false }
  )
}

// ============================================
// COURSES HOOKS
// ============================================

export function useCourses() {
  const { data: user } = useUser()

  return useSWR<CourseWithModules[]>(
    user ? ['courses', user.id] : 'courses',
    async () => {
      const supabase = createClient()
      const courses = await fetchCoursesWithCurriculum(supabase, {
        userId: user?.id,
      })

      return courses
    },
    {
      fallbackData: [],
      revalidateOnFocus: false,
    }
  )
}

export function useCourse(courseId: string) {
  const { data: user } = useUser()
  const { data: courses } = useCourses()

  return useSWR<CourseWithModules | null>(
    courseId ? ['course', courseId, user?.id] : null,
    async () => {
      if (courses) {
        const course = courses.find((c) => c.id === courseId)
        if (course) return course
      }

      const supabase = createClient()
      const course = await fetchCourseWithCurriculum(supabase, courseId, {
        userId: user?.id,
      })

      return course ?? null
    },
    {
      fallbackData: null,
      revalidateOnFocus: false,
    }
  )
}

// ============================================
// USER STATS HOOKS
// ============================================

export function useUserStats() {
  const { data: user } = useUser()

  return useSWR<UserStats>(
    user ? ['stats', user.id] : null,
    async () => {
      if (!user) return emptyUserStats

      const supabase = createClient()

      // Get all user progress
      const { data: progress, error } = await supabase
        .from('lesson_progress')
        .select(`
          *,
          lessons:lesson_id (
            module_id,
            modules:module_id (
              course_id
            )
          )
        `)
        .eq('user_id', user.id)

      if (error || !progress) {
        console.error('Error fetching user stats:', error)
        return emptyUserStats
      }

      // Calculate stats
      const completedLessons = progress.filter(p => p.completed)
      
      // Get unique course IDs
      const courseProgress = new Map<string, { total: number; completed: number }>()
      
      progress.forEach(p => {
        const courseId = (p.lessons as any)?.modules?.course_id
        if (courseId) {
          const current = courseProgress.get(courseId) || { total: 0, completed: 0 }
          current.total++
          if (p.completed) current.completed++
          courseProgress.set(courseId, current)
        }
      })

      const completedCourses = Array.from(courseProgress.values()).filter(
        c => c.total > 0 && c.completed === c.total
      ).length

      const inProgressCourses = Array.from(courseProgress.values()).filter(
        c => c.completed > 0 && c.completed < c.total
      ).length

      // Lessons completed this week
      const oneWeekAgo = new Date()
      oneWeekAgo.setDate(oneWeekAgo.getDate() - 7)
      const lessonsThisWeek = completedLessons.filter(
        l => l.completed_at && new Date(l.completed_at) > oneWeekAgo
      ).length

      return {
        total_courses: courseProgress.size,
        completed_courses: completedCourses,
        in_progress_courses: inProgressCourses,
        total_hours_learned: Math.round(completedLessons.length * 0.25),
        current_streak: 0, // Would need more complex calculation
        longest_streak: 0,
        lessons_completed_this_week: lessonsThisWeek,
        average_quiz_score: 0,
      }
    },
    {
      fallbackData: emptyUserStats,
      revalidateOnFocus: false,
    }
  )
}

// ============================================
// CHAT HOOKS
// ============================================

export function useChatHistory(lessonId: string) {
  const { data: user } = useUser()

  return useSWR<ChatMessage[]>(
    user && lessonId ? ['chat', user.id, lessonId] : null,
    async () => {
      if (!user) return []

      const supabase = createClient()
      const { data, error } = await supabase
        .from('chat_history')
        .select('*')
        .eq('user_id', user.id)
        .eq('lesson_id', lessonId)
        .order('created_at', { ascending: true })

      if (error) {
        console.error('Error fetching chat history:', error)
        return []
      }

      return data || []
    },
    {
      fallbackData: [],
      revalidateOnFocus: false,
    }
  )
}

// ============================================
// PROGRESS MUTATIONS
// ============================================

export async function markLessonComplete(userId: string, lessonId: string) {
  const supabase = createClient()

  const { data, error } = await supabase
    .from('lesson_progress')
    .upsert(
      {
        user_id: userId,
        lesson_id: lessonId,
        completed: true,
        completed_at: new Date().toISOString(),
      },
      { onConflict: 'user_id,lesson_id' }
    )
    .select()
    .single()

  if (error) {
    console.error('Error marking lesson complete:', error)
    return null
  }

  return data
}

export async function markLessonIncomplete(userId: string, lessonId: string) {
  const supabase = createClient()

  const { data, error } = await supabase
    .from('lesson_progress')
    .upsert(
      {
        user_id: userId,
        lesson_id: lessonId,
        completed: false,
        completed_at: null,
      },
      { onConflict: 'user_id,lesson_id' }
    )
    .select()
    .single()

  if (error) {
    console.error('Error marking lesson incomplete:', error)
    return null
  }

  return data
}
