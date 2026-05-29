/**
 * Server-side chat persistence for Route Handlers (`createClient` from `@/lib/supabase/server`).
 * Use `@/lib/ai-tutor/tutor-api-server` `fetchChatHistoryServer` for reads — browser helpers stay in `@/lib/chat`.
 */

import type { SupabaseClient } from '@supabase/supabase-js'
import type { ChatMessage } from '@/lib/types'

export async function insertChatHistoryServerSide(
  supabase: SupabaseClient,
  args: {
    userId: string
    lessonId: string
    role: 'user' | 'assistant'
    content: string
  }
): Promise<{ message: ChatMessage | null; error: Error | null }> {
  const { data, error } = await supabase
    .from('chat_history')
    .insert({
      user_id: args.userId,
      lesson_id: args.lessonId,
      role: args.role,
      message: args.content,
    })
    .select('id, user_id, lesson_id, role, message, created_at')
    .single()

  if (error) {
    return { message: null, error: new Error(error.message) }
  }

  const row = data as {
    id: string
    user_id: string
    lesson_id: string
    role: 'user' | 'assistant'
    message: string
    created_at: string
  }
  return {
    message: {
      id: row.id,
      user_id: row.user_id,
      lesson_id: row.lesson_id,
      role: row.role,
      // DB column is `message`; internal transport remains `content`.
      content: row.message ?? '',
      created_at: row.created_at,
    },
    error: null,
  }
}
