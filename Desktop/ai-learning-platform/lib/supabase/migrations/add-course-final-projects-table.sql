-- Ensure course_final_projects exists for course pages.
-- Compatible with older deployments that may have `requirements` instead of `instructions`.

CREATE TABLE IF NOT EXISTS public.course_final_projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id UUID NOT NULL UNIQUE REFERENCES public.courses(id) ON DELETE CASCADE,
  title TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  instructions TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_course_final_projects_course_id
  ON public.course_final_projects(course_id);

ALTER TABLE public.course_final_projects
  ADD COLUMN IF NOT EXISTS instructions TEXT NOT NULL DEFAULT '';

ALTER TABLE public.course_final_projects ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "authenticated_read_course_final_projects" ON public.course_final_projects;
CREATE POLICY "authenticated_read_course_final_projects"
  ON public.course_final_projects FOR SELECT
  TO authenticated
  USING (true);
