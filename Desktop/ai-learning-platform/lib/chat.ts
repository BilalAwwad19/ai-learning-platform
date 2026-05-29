import { createClient } from '@/lib/supabase/client'
import type { ChatMessage } from '@/lib/types'

// Fetch chat history for a lesson
export async function getChatHistory(
  userId: string,
  lessonId: string
): Promise<ChatMessage[]> {
  const supabase = createClient()

  const { data, error } = await supabase
    .from('chat_history')
    .select('id, user_id, lesson_id, role, message, created_at')
    .eq('user_id', userId)
    .eq('lesson_id', lessonId)
    .order('created_at', { ascending: true })

  if (error) {
    console.error('Error fetching chat history:', error)
    return []
  }

  return (data ?? []).map((row) => {
    const r = row as {
      id: string
      user_id: string
      lesson_id: string
      role: 'user' | 'assistant'
      message: string
      created_at: string
    }
    return {
      id: r.id,
      user_id: r.user_id,
      lesson_id: r.lesson_id,
      role: r.role,
      // DB field `message` maps to internal `content`.
      content: r.message ?? '',
      created_at: r.created_at,
    }
  })
}

// Save a chat message
export async function saveChatMessage(
  userId: string,
  lessonId: string,
  role: 'user' | 'assistant',
  content: string
): Promise<ChatMessage | null> {
  const supabase = createClient()

  const { data, error } = await supabase
    .from('chat_history')
    .insert({
      user_id: userId,
      lesson_id: lessonId,
      role,
      message: content,
    })
    .select('id, user_id, lesson_id, role, message, created_at')
    .single()

  if (error) {
    console.error('Error saving chat message:', error)
    return null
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
    id: row.id,
    user_id: row.user_id,
    lesson_id: row.lesson_id,
    role: row.role,
    content: row.message ?? '',
    created_at: row.created_at,
  }
}

// Clear chat history for a lesson (optional - user may want to start fresh)
export async function clearChatHistory(
  userId: string,
  lessonId: string
): Promise<boolean> {
  const supabase = createClient()

  const { error } = await supabase
    .from('chat_history')
    .delete()
    .eq('user_id', userId)
    .eq('lesson_id', lessonId)

  if (error) {
    console.error('Error clearing chat history:', error)
    return false
  }

  return true
}

// Get recent chat sessions across lessons (for dashboard)
export async function getRecentChatSessions(
  userId: string,
  limit: number = 5
): Promise<{ lesson_id: string; last_message: string; created_at: string }[]> {
  const supabase = createClient()

  // Get the most recent message for each lesson
  const { data, error } = await supabase
    .from('chat_history')
    .select('lesson_id, message, created_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })

  if (error) {
    console.error('Error fetching recent chat sessions:', error)
    return []
  }

  // Group by lesson and get most recent
  const lessonMap = new Map<string, { lesson_id: string; last_message: string; created_at: string }>()
  
  data?.forEach(msg => {
    const row = msg as { lesson_id: string; message: string; created_at: string }
    if (!lessonMap.has(msg.lesson_id)) {
      lessonMap.set(msg.lesson_id, {
        lesson_id: row.lesson_id,
        last_message: row.message ?? '',
        created_at: row.created_at,
      })
    }
  })

  return Array.from(lessonMap.values()).slice(0, limit)
}
