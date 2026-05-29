-- Student-facing RLS for lesson_progress (run after lesson_progress exists).
-- Ensures learners only read/write their own progress rows (admins keep separate policies).

ALTER TABLE IF EXISTS public.lesson_progress ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Students select own lesson_progress" ON public.lesson_progress;
CREATE POLICY "Students select own lesson_progress"
  ON public.lesson_progress FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Students insert own lesson_progress" ON public.lesson_progress;
CREATE POLICY "Students insert own lesson_progress"
  ON public.lesson_progress FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Students update own lesson_progress" ON public.lesson_progress;
CREATE POLICY "Students update own lesson_progress"
  ON public.lesson_progress FOR UPDATE TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Students delete own lesson_progress" ON public.lesson_progress;
CREATE POLICY "Students delete own lesson_progress"
  ON public.lesson_progress FOR DELETE TO authenticated
  USING (auth.uid() = user_id);
