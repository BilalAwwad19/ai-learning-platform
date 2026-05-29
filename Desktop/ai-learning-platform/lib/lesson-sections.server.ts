import 'server-only'

import { cache } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'

import { fetchLessonSections } from '@/lib/lesson-sections'
import type { LessonSection } from '@/lib/types'

/** One fetch per lesson per server request (deduped across page + tutor helpers). */
export const fetchLessonSectionsCached = cache(
  async (
    supabase: SupabaseClient,
    lessonId: string
  ): Promise<LessonSection[]> => fetchLessonSections(supabase, lessonId)
)
