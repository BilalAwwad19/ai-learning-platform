-- Final project system (run in Supabase SQL Editor)
-- Creates course_final_projects, project_submissions, storage bucket, and RLS.

-- Course-level final project brief (one per course)
CREATE TABLE IF NOT EXISTS public.course_final_projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id UUID NOT NULL UNIQUE REFERENCES public.courses(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  requirements TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_course_final_projects_course_id
  ON public.course_final_projects(course_id);

-- Student submissions
CREATE TABLE IF NOT EXISTS public.project_submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  course_id UUID NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  file_url TEXT NOT NULL,
  file_name TEXT,
  status TEXT NOT NULL DEFAULT 'submitted'
    CHECK (status IN ('submitted', 'reviewed', 'approved', 'rejected')),
  feedback TEXT,
  grade INTEGER CHECK (grade IS NULL OR (grade >= 0 AND grade <= 100)),
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, course_id)
);

CREATE INDEX IF NOT EXISTS idx_project_submissions_course_id
  ON public.project_submissions(course_id);
CREATE INDEX IF NOT EXISTS idx_project_submissions_user_id
  ON public.project_submissions(user_id);

-- updated_at trigger
DROP TRIGGER IF EXISTS update_course_final_projects_updated_at ON public.course_final_projects;
CREATE TRIGGER update_course_final_projects_updated_at
  BEFORE UPDATE ON public.course_final_projects
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS update_project_submissions_updated_at ON public.project_submissions;
CREATE TRIGGER update_project_submissions_updated_at
  BEFORE UPDATE ON public.project_submissions
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

ALTER TABLE public.course_final_projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_submissions ENABLE ROW LEVEL SECURITY;

-- course_final_projects: authenticated users can read; admins manage
DROP POLICY IF EXISTS "authenticated_read_course_final_projects" ON public.course_final_projects;
CREATE POLICY "authenticated_read_course_final_projects"
  ON public.course_final_projects FOR SELECT
  TO authenticated
  USING (true);

DROP POLICY IF EXISTS "admin_manage_course_final_projects" ON public.course_final_projects;
CREATE POLICY "admin_manage_course_final_projects"
  ON public.course_final_projects FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- project_submissions: students own rows; admins all
DROP POLICY IF EXISTS "students_select_own_submissions" ON public.project_submissions;
CREATE POLICY "students_select_own_submissions"
  ON public.project_submissions FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id OR public.is_admin());

DROP POLICY IF EXISTS "students_insert_own_submissions" ON public.project_submissions;
CREATE POLICY "students_insert_own_submissions"
  ON public.project_submissions FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id AND NOT public.is_admin());

DROP POLICY IF EXISTS "students_update_own_submissions" ON public.project_submissions;
CREATE POLICY "students_update_own_submissions"
  ON public.project_submissions FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id AND status = 'submitted' AND NOT public.is_admin())
  WITH CHECK (auth.uid() = user_id AND status = 'submitted');

DROP POLICY IF EXISTS "admin_manage_submissions" ON public.project_submissions;
CREATE POLICY "admin_manage_submissions"
  ON public.project_submissions FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- Storage bucket (private)
INSERT INTO storage.buckets (id, name, public)
VALUES ('final-projects', 'final-projects', false)
ON CONFLICT (id) DO NOTHING;

-- Students upload/read files under {user_id}/...
DROP POLICY IF EXISTS "final_projects_student_insert" ON storage.objects;
CREATE POLICY "final_projects_student_insert"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'final-projects'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "final_projects_student_select" ON storage.objects;
CREATE POLICY "final_projects_student_select"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'final-projects'
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR public.is_admin()
    )
  );

DROP POLICY IF EXISTS "final_projects_student_update" ON storage.objects;
CREATE POLICY "final_projects_student_update"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'final-projects'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "final_projects_admin_all" ON storage.objects;
CREATE POLICY "final_projects_admin_all"
  ON storage.objects FOR ALL
  TO authenticated
  USING (bucket_id = 'final-projects' AND public.is_admin())
  WITH CHECK (bucket_id = 'final-projects' AND public.is_admin());
