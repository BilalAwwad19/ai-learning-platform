-- Course completion certificates (run in Supabase SQL Editor)

CREATE TABLE IF NOT EXISTS public.certificates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  course_id UUID NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  grade INTEGER CHECK (grade IS NULL OR (grade >= 0 AND grade <= 100)),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, course_id)
);

CREATE INDEX IF NOT EXISTS idx_certificates_user_id
  ON public.certificates(user_id);
CREATE INDEX IF NOT EXISTS idx_certificates_course_id
  ON public.certificates(course_id);

ALTER TABLE public.certificates ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "students_select_own_certificates" ON public.certificates;
CREATE POLICY "students_select_own_certificates"
  ON public.certificates FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id OR public.is_admin());

DROP POLICY IF EXISTS "students_insert_own_certificates" ON public.certificates;
CREATE POLICY "students_insert_own_certificates"
  ON public.certificates FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id AND NOT public.is_admin());
