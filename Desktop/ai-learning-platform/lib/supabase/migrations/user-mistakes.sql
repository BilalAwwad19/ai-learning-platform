-- Per-concept mistake tracking for adaptive tutor hints.

CREATE TABLE IF NOT EXISTS public.user_mistakes (
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  lesson_id UUID NOT NULL REFERENCES public.lessons(id) ON DELETE CASCADE,
  concept TEXT NOT NULL,
  mistake_count INTEGER NOT NULL DEFAULT 1 CHECK (mistake_count >= 0),
  last_wrong_answer TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, lesson_id, concept)
);

CREATE INDEX IF NOT EXISTS idx_user_mistakes_user_lesson
  ON public.user_mistakes(user_id, lesson_id);

ALTER TABLE public.user_mistakes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can read own mistakes" ON public.user_mistakes;
DROP POLICY IF EXISTS "Users can insert own mistakes" ON public.user_mistakes;
DROP POLICY IF EXISTS "Users can update own mistakes" ON public.user_mistakes;

CREATE POLICY "Users can read own mistakes"
  ON public.user_mistakes FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own mistakes"
  ON public.user_mistakes FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own mistakes"
  ON public.user_mistakes FOR UPDATE TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);
