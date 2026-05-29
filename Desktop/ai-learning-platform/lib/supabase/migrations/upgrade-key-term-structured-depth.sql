-- Structured key_term JSON in lesson_sections.content + Python Program Flow depth content
-- Run in Supabase SQL editor.

COMMENT ON COLUMN lesson_sections.content IS
  'Section body. For type=key_term prefer JSON: {"definition","basic_usage","examples","edge_cases"?,"depth"?}. Legacy markdown supported.';

UPDATE lesson_sections s
SET content = $json$
{
  "definition": "The break statement immediately exits the innermost active for or while loop. Execution continues on the first line after that loop.",
  "basic_usage": "Place break inside a loop body, usually under an if condition, when you want to stop the loop early instead of running every iteration.",
  "examples": "### In a for loop\n```python\nfor n in range(5):\n    if n == 3:\n        break\n    print(n)\n```\nOutput: 0, 1, 2 — the loop stops when n is 3.\n\n### In a while loop\n```python\ncount = 0\nwhile count < 5:\n    if count == 3:\n        break\n    print(count)\n    count += 1\n```\nOutput: 0, 1, 2 — same behavior: break ends the while loop immediately.\n\n**Behavior:** break only affects the innermost loop it is written inside.",
  "depth": "intermediate"
}
$json$
FROM lessons l
WHERE s.lesson_id = l.id
  AND s.type = 'key_term'
  AND lower(trim(s.title)) = 'break'
  AND (l.title ILIKE '%Python Program Flow%' OR l.title ILIKE '%Program Flow%');

UPDATE lesson_sections s
SET content = $json$
{
  "definition": "The continue statement skips the rest of the current loop iteration and moves to the next iteration of the same for or while loop.",
  "basic_usage": "Place continue inside a loop body, usually under an if condition, when you want to skip one case but keep looping.",
  "examples": "### In a for loop\n```python\nfor n in range(5):\n    if n == 3:\n        continue\n    print(n)\n```\nOutput: 0, 1, 2, 4 — iteration 3 is skipped.\n\n### In a while loop\n```python\ncount = 0\nwhile count < 5:\n    count += 1\n    if count == 3:\n        continue\n    print(count)\n```\nOutput: 1, 2, 4, 5 — when count is 3, the print is skipped but the loop continues.\n\n**Behavior:** continue only affects the current iteration of the innermost loop.",
  "depth": "intermediate"
}
$json$
FROM lessons l
WHERE s.lesson_id = l.id
  AND s.type = 'key_term'
  AND lower(trim(s.title)) = 'continue'
  AND (l.title ILIKE '%Python Program Flow%' OR l.title ILIKE '%Program Flow%');
