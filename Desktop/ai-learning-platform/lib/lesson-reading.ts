/**
 * Reading-comfort tokens for lesson content (display only).
 */

/** Optimal line length for long-form reading (~65 characters). */
export const LESSON_READING_MAX_WIDTH = "max-w-[65ch]"

export const LESSON_READING_PROSE =
  "mx-auto w-full max-w-[65ch] text-[1.0625rem] leading-[1.75] tracking-[0.012em] text-foreground/95"

export const LESSON_READING_CONTAINER = "mx-auto w-full max-w-3xl"

/** Matches ds.learning.stackLoose */
export const LESSON_SECTION_SPACING = "space-y-6 md:space-y-8"

export const LESSON_SECTION_BODY = "lesson-section-body"

export const LESSON_CODE_SCROLL =
  "lesson-code-scroll max-h-[min(22rem,45vh)] overflow-auto overscroll-contain scroll-smooth"

export const LESSON_CODE_BLOCK =
  "lesson-code-block overflow-hidden rounded-lg border border-border/60 bg-muted/30 shadow-sm"

export const LESSON_CODE_HEADER =
  "border-b border-border/50 bg-muted/40 px-3 py-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground"

/** Per-section reading tone — calm, distinct without loud colors. */
export const lessonSectionSurface: Record<
  string,
  { wrapper: string; prose?: string }
> = {
  objective: {
    wrapper:
      "rounded-lg border border-sky-500/15 bg-sky-500/[0.04] px-4 py-4 md:px-5 md:py-5 space-y-0",
    prose: "[&_ul]:space-y-2.5 [&_li]:leading-relaxed",
  },
  explanation: {
    wrapper: "px-0.5 py-1",
  },
  example: {
    wrapper: "space-y-4",
  },
  key_term: {
    wrapper: "",
  },
  practice: {
    wrapper:
      "rounded-lg border border-emerald-500/15 bg-emerald-500/[0.03] p-4 md:p-5",
  },
  quiz: {
    wrapper:
      "rounded-lg border border-teal-500/15 bg-teal-500/[0.03] p-4 md:p-5",
  },
  summary: {
    wrapper:
      "rounded-lg border border-primary/10 bg-primary/[0.03] px-4 py-4 md:px-5 md:py-5",
    prose: "[&_p:last-child]:mb-0",
  },
}

export function lessonSectionSurfaceFor(type: string) {
  return lessonSectionSurface[type] ?? { wrapper: "py-1" }
}
