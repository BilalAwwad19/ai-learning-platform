import { z } from 'zod'

/**
 * Canonical structured output from the tutoring model after engine post-processing.
 * The raw model must aim for this shape; we validate and optionally repair via Zod.
 */
export const tutorStructuredResponseSchema = z.object({
  feedback: z
    .string()
    .describe('Concrete feedback on the learner attempt for this step'),
  evaluation: z
    .string()
    .describe('Objective assessment vs step objective (no casual chat)'),
  score: z
    .number()
    .min(0)
    .max(100)
    .describe('Mastery signal for this step; gates advancement'),
  next_step: z
    .number()
    .int()
    .positive()
    .describe('Suggested next step number (engine may override)'),
  should_advance: z
    .boolean()
    .describe('Whether the model believes criteria for advancement are met'),
  hint: z
    .string()
    .describe('Short next action hint if not advancing; empty string if advancing'),
})

export type TutorStructuredResponse = z.infer<typeof tutorStructuredResponseSchema>

/** Strict parse — throws ZodError if invalid */
export function parseTutorStructuredResponse(
  value: unknown
): TutorStructuredResponse {
  return tutorStructuredResponseSchema.parse(value)
}

/** Lenient parse with safe defaults for integration resilience */
export function safeParseTutorStructuredResponse(
  value: unknown
): TutorStructuredResponse | null {
  const result = tutorStructuredResponseSchema.safeParse(value)
  return result.success ? result.data : null
}

/**
 * Extract JSON object from model output that may include markdown fences or prose.
 */
export function extractJsonObject(raw: string): unknown {
  const trimmed = raw.trim()

  const fence = trimmed.match(/^```(?:json)?\s*([\s\S]*?)```$/im)
  const candidate = fence ? fence[1].trim() : trimmed

  const start = candidate.indexOf('{')
  const end = candidate.lastIndexOf('}')
  if (start === -1 || end === -1 || end <= start) {
    throw new Error('[ai-tutor] No JSON object found in model output')
  }

  const slice = candidate.slice(start, end + 1)
  return JSON.parse(slice) as unknown
}
