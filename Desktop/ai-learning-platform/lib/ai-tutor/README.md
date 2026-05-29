# AI tutor layer

Production separation:

| Layer | Responsibility |
|--------|----------------|
| **`/lib/ai-tutor`** | Pure tutoring logic: prompts, lesson engine gates, OpenAI adapter, typed responses — **no HTTP**. |
| **`/app/api/ai/tutor/route.ts`** | Orchestration: Supabase auth, enrollment, step validation, persistence (`chat_history`, `user_lesson_state`, `lesson_progress`), structured JSON responses & errors. |
| **LMS core** | Courses, modules, lessons, enrollments, sequential completion (`/lib/courses`, `/lib/lesson-sequence`, `/lib/lesson-progress`). |
| **`/app/api/chat`** | Optional **general** lesson assistant (`/lib/tutor-prompt`) — **not** mounted on structured lesson pages; uses `/lib/chat-server` for DB access. |

Lesson UI must call **`POST /api/ai/tutor` only** for step-based tutoring.
