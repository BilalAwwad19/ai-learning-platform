-- Global lesson difficulty cap for guided practice / tutor questions
-- Run in Supabase SQL editor.

ALTER TABLE lessons
  ADD COLUMN IF NOT EXISTS lesson_difficulty TEXT NOT NULL DEFAULT 'basic';

ALTER TABLE lessons DROP CONSTRAINT IF EXISTS lessons_lesson_difficulty_check;

ALTER TABLE lessons ADD CONSTRAINT lessons_lesson_difficulty_check CHECK (
  lesson_difficulty IN ('basic', 'intermediate', 'advanced')
);

COMMENT ON COLUMN lessons.lesson_difficulty IS
  'Caps guided practice question depth: effective depth = min(concept depth, lesson_difficulty).';

-- Python Program Flow: beginner lesson — intermediate key terms behave as basic in questions
UPDATE lessons
SET lesson_difficulty = 'basic'
WHERE title ILIKE '%Python Program Flow%'
   OR title ILIKE '%Program Flow%';
