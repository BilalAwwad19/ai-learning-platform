-- key_term section type + Python Program Flow break/continue definitions
-- Run in Supabase SQL editor.

ALTER TABLE lesson_sections DROP CONSTRAINT IF EXISTS lesson_sections_type_check;

ALTER TABLE lesson_sections ADD CONSTRAINT lesson_sections_type_check CHECK (
  type IN (
    'objective',
    'explanation',
    'example',
    'key_term',
    'practice',
    'quiz',
    'summary'
  )
);

WITH target_lesson AS (
  SELECT
    l.id AS lesson_id,
    COALESCE(MAX(s."order"), -1) AS max_order
  FROM lessons l
  LEFT JOIN lesson_sections s ON s.lesson_id = l.id
  WHERE l.title ILIKE '%Python Program Flow%'
     OR l.title ILIKE '%Program Flow%'
  GROUP BY l.id
),
break_insert AS (
  INSERT INTO lesson_sections (lesson_id, type, title, content, "order")
  SELECT
    tl.lesson_id,
    'key_term',
    'break',
    $break$
**Definition:** `break` immediately stops the innermost loop you are in (a `for` or `while` loop) and jumps to the first line after that loop.

**Usage:**
```python
for n in range(5):
    if n == 3:
        break
    print(n)
# prints 0, 1, 2 — then the loop ends when n is 3
```

Use `break` when you want to exit a loop early because a condition is met (for example, you found the value you were searching for).
$break$,
    tl.max_order + 1
  FROM target_lesson tl
  WHERE NOT EXISTS (
    SELECT 1
    FROM lesson_sections s
    WHERE s.lesson_id = tl.lesson_id
      AND s.type = 'key_term'
      AND lower(trim(s.title)) = 'break'
  )
  RETURNING lesson_id, "order" AS inserted_order
),
continue_base AS (
  SELECT
    tl.lesson_id,
    GREATEST(
      tl.max_order + 1,
      COALESCE((SELECT MAX(inserted_order) FROM break_insert), tl.max_order + 1)
    ) AS after_break_order
  FROM target_lesson tl
)
INSERT INTO lesson_sections (lesson_id, type, title, content, "order")
SELECT
  cb.lesson_id,
  'key_term',
  'continue',
  $continue$
**Definition:** `continue` skips the rest of the current loop iteration and goes straight to the next iteration of the same loop.

**Usage:**
```python
for n in range(5):
    if n == 3:
        continue
    print(n)
# prints 0, 1, 2, 4 — iteration 3 is skipped
```

Use `continue` when you want to ignore one case inside a loop but keep looping for other values.
$continue$,
  cb.after_break_order + 1
FROM continue_base cb
WHERE NOT EXISTS (
  SELECT 1
  FROM lesson_sections s
  WHERE s.lesson_id = cb.lesson_id
    AND s.type = 'key_term'
    AND lower(trim(s.title)) = 'continue'
);
