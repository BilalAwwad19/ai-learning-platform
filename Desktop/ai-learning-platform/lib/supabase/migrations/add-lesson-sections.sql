-- Structured lesson content (replaces single lessons.content blob for LMS UI)
CREATE TABLE IF NOT EXISTS lesson_sections (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  lesson_id UUID NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (
    type IN ('objective', 'explanation', 'example', 'key_term', 'practice', 'quiz', 'summary')
  ),
  title TEXT NOT NULL DEFAULT '',
  content TEXT NOT NULL DEFAULT '',
  "order" INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_lesson_sections_lesson_id ON lesson_sections(lesson_id);
CREATE INDEX IF NOT EXISTS idx_lesson_sections_lesson_order ON lesson_sections(lesson_id, "order");

CREATE TRIGGER update_lesson_sections_updated_at BEFORE UPDATE ON lesson_sections
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

ALTER TABLE lesson_sections ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view lesson sections of published courses"
  ON lesson_sections FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM lessons
    JOIN modules ON modules.id = lessons.module_id
    JOIN courses ON courses.id = modules.course_id
    WHERE lessons.id = lesson_sections.lesson_id
      AND courses.is_published = true
  ));

CREATE POLICY "Enrolled users can view lesson sections"
  ON lesson_sections FOR SELECT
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
