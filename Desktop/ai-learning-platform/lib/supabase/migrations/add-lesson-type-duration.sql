-- Run in Supabase SQL editor to add lesson display fields for existing projects.
-- Safe for rows that predate these columns (defaults apply to existing rows).

ALTER TABLE lessons
  ADD COLUMN IF NOT EXISTS type TEXT DEFAULT 'reading';

ALTER TABLE lessons
  ADD COLUMN IF NOT EXISTS duration TEXT DEFAULT '0 min';

-- Backfill any NULLs if columns existed without defaults
UPDATE lessons SET type = 'reading' WHERE type IS NULL;
UPDATE lessons SET duration = '0 min' WHERE duration IS NULL;
