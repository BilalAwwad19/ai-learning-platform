# LMS architecture boundaries

## Layer rules

| Layer | Responsibility | Must not |
|-------|----------------|----------|
| **UI** (`app/`, `components/`) | Render props and call server actions / APIs | Business rules, grading, completion checks, certificate issuance |
| **Server** (`lib/server/`, `app/api/`, `*-actions.ts`) | Auth, validation, orchestration, persistence | React state, DOM |
| **Lib** (`lib/`) | Shared pure helpers and **source-of-truth** modules | UI state, React hooks |

## Source of truth (do not duplicate)

| Domain | Module | Entry points |
|--------|--------|--------------|
| **Course completed** | `lib/course-completion.ts` | `isCourseCompleted()`, `evaluateCourseCompletion()`, `canCompleteCourse()` |
| **Course progress %** | `lib/course-completion.ts` | `enrichCoursesWithCompletion()` → `course.progress`, `is_course_complete` |
| **Lesson tutor evaluation** | `lib/tutor/session-engine.ts` | `POST /api/tutor/session` |
| **Lesson pass (mastery)** | `lib/tutor/mastery-constants.ts` | `LESSON_MASTERY_PASS_THRESHOLD`, `isLessonMasteryPassing()` |
| **Certificates** | `lib/certificates.ts` | `generateCertificate()`, `isCertificateAvailable()` (delegates to completion) |
| **Guided flow step %** | `lib/learning-progress-metrics.ts` | `flowStepsProgressPercent()` (display index only) |

## Data flow

1. Server loads course with `enrichCoursesWithCompletion()` or `evaluateCourseCompletion()`.
2. UI reads `completion`, `is_course_complete`, `progress` from props — no local recomputation.
3. Client tutor UI posts answers to `/api/tutor/session` only.
4. Certificates are created via `generateCertificate()` on the server (page loader or `completeCourseAction`).
