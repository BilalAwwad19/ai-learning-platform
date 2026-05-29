-- Admin RLS policies (run in Supabase SQL Editor)
-- Allows users with profiles.role = 'admin' to manage platform data.
-- Does not change table schema.

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin'
  );
$$;

GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;

-- Courses
DROP POLICY IF EXISTS "admin_manage_courses" ON public.courses;
CREATE POLICY "admin_manage_courses"
  ON public.courses
  FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- Modules
DROP POLICY IF EXISTS "admin_manage_modules" ON public.modules;
CREATE POLICY "admin_manage_modules"
  ON public.modules
  FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- Lessons
DROP POLICY IF EXISTS "admin_manage_lessons" ON public.lessons;
CREATE POLICY "admin_manage_lessons"
  ON public.lessons
  FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- Profiles (read all, update any for role management)
DROP POLICY IF EXISTS "admin_select_profiles" ON public.profiles;
CREATE POLICY "admin_select_profiles"
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (public.is_admin());

DROP POLICY IF EXISTS "admin_update_profiles" ON public.profiles;
CREATE POLICY "admin_update_profiles"
  ON public.profiles
  FOR UPDATE
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- Enrollments
DROP POLICY IF EXISTS "admin_manage_enrollments" ON public.enrollments;
CREATE POLICY "admin_manage_enrollments"
  ON public.enrollments
  FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- Lesson progress (read for admin user reports)
DROP POLICY IF EXISTS "admin_select_lesson_progress" ON public.lesson_progress;
CREATE POLICY "admin_select_lesson_progress"
  ON public.lesson_progress
  FOR SELECT
  TO authenticated
  USING (public.is_admin());
