-- Rule-based tutor progress table (run in Supabase SQL editor).

CREATE TABLE IF NOT EXISTS public.user_lesson_progress (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  lesson_id UUID NOT NULL REFERENCES public.lessons(id) ON DELETE CASCADE,
  current_step INTEGER NOT NULL DEFAULT 1 CHECK (current_step >= 1),
  mastery_score INTEGER NOT NULL DEFAULT 0 CHECK (mastery_score >= 0),
  completed BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, lesson_id)
);

CREATE INDEX IF NOT EXISTS idx_user_lesson_progress_user_lesson
  ON public.user_lesson_progress(user_id, lesson_id);

CREATE INDEX IF NOT EXISTS idx_user_lesson_progress_lesson
  ON public.user_lesson_progress(lesson_id);

ALTER TABLE public.user_lesson_progress ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can read own tutor progress" ON public.user_lesson_progress;
DROP POLICY IF EXISTS "Users can insert own tutor progress" ON public.user_lesson_progress;
DROP POLICY IF EXISTS "Users can update own tutor progress" ON public.user_lesson_progress;

CREATE POLICY "Users can read own tutor progress"
  ON public.user_lesson_progress FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own tutor progress"
  ON public.user_lesson_progress FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own tutor progress"
  ON public.user_lesson_progress FOR UPDATE TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);
