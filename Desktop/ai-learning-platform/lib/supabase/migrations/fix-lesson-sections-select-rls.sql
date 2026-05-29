-- Allow enrolled learners to read lesson_sections (in addition to published-course policy).
-- Run in Supabase SQL editor if lesson tab shows empty content despite rows existing.

DROP POLICY IF EXISTS "Enrolled users can view lesson sections" ON lesson_sections;

CREATE POLICY "Enrolled users can view lesson sections"
  ON lesson_sections
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM lessons l
      INNER JOIN modules m ON m.id = l.module_id
      INNER JOIN enrollments e ON e.course_id = m.course_id
      WHERE l.id = lesson_sections.lesson_id
        AND e.user_id = auth.uid()
    )
  );

-- Optional local debugging only (do not use in production):
-- DROP POLICY IF EXISTS "debug_allow_all_lesson_sections_select" ON lesson_sections;
-- CREATE POLICY "debug_allow_all_lesson_sections_select"
--   ON lesson_sections FOR SELECT TO authenticated USING (true);
