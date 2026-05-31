/**
 * Cosmetic UI timing for tutor responses (does not delay API or evaluation).
 */

export const TUTOR_THINKING_MIN_MS = 480

export const TUTOR_THINKING_MAX_MS = 920

const THINKING_LINES = [
  'Reading your answer…',
  'Thinking this through with you…',
  'Connecting this to the lesson…',
  'One moment while I review…',
] as const

export function pickTutorThinkingMessage(seed: string): string {
  const hash = seed.split('').reduce((acc, c) => acc + c.charCodeAt(0), 0)
  return THINKING_LINES[Math.abs(hash) % THINKING_LINES.length]
}

export async function waitForTutorReveal(startedAtMs: number): Promise<void> {
  const elapsed = Date.now() - startedAtMs
  const target =
    TUTOR_THINKING_MIN_MS +
    Math.floor(Math.random() * (TUTOR_THINKING_MAX_MS - TUTOR_THINKING_MIN_MS + 1))
  const remaining = Math.max(0, target - elapsed)
  if (remaining === 0) return
  await new Promise<void>((resolve) => {
    setTimeout(resolve, remaining)
  })
}
