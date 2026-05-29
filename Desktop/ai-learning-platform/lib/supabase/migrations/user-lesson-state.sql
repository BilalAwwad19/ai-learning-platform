-- Structured AI tutor state per user per lesson (run in Supabase SQL editor).
-- Step + score + completion only; tutor text lives in chat_history structured payloads.

CREATE TABLE IF NOT EXISTS public.user_lesson_state (
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  lesson_id UUID NOT NULL REFERENCES public.lessons(id) ON DELETE CASCADE,
  current_step INTEGER NOT NULL DEFAULT 1 CHECK (current_step >= 1),
  last_score INTEGER CHECK (last_score IS NULL OR (last_score >= 1 AND last_score <= 10)),
  completion_status TEXT NOT NULL DEFAULT 'in_progress'
    CHECK (completion_status IN ('in_progress', 'completed')),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, lesson_id)
);

CREATE INDEX IF NOT EXISTS idx_user_lesson_state_lesson
  ON public.user_lesson_state(lesson_id);

ALTER TABLE public.user_lesson_state ENABLE ROW LEVEL SECURITY;

-- Replace legacy policy names if re-running migration
DROP POLICY IF EXISTS "Users select own lesson tutor state" ON public.user_lesson_state;
DROP POLICY IF EXISTS "Users insert own lesson tutor state" ON public.user_lesson_state;
DROP POLICY IF EXISTS "Users update own lesson tutor state" ON public.user_lesson_state;
DROP POLICY IF EXISTS "Users delete own lesson tutor state" ON public.user_lesson_state;
DROP POLICY IF EXISTS "Users can read own state" ON public.user_lesson_state;
DROP POLICY IF EXISTS "Users can insert own state" ON public.user_lesson_state;
DROP POLICY IF EXISTS "Users can update own state" ON public.user_lesson_state;

CREATE POLICY "Users can read own state"
  ON public.user_lesson_state FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own state"
  ON public.user_lesson_state FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own state"
  ON public.user_lesson_state FOR UPDATE TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);
