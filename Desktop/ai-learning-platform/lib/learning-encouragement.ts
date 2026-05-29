/**
 * Short motivational copy for guided learning (cosmetic only).
 */

export const ENCOURAGEMENT_ON_CORRECT = [
  "You're doing great!",
  "Nice work — keep going!",
  "You're getting it!",
  "Strong answer!",
] as const

export const ENCOURAGEMENT_ON_ADVANCE = [
  "Keep going!",
  "You're on a roll!",
  "Great momentum!",
  "Step complete — onward!",
] as const

export const ENCOURAGEMENT_ON_MILESTONE = [
  "Halfway there!",
  "Almost done with this lesson!",
  "You're making real progress!",
] as const

export const ENCOURAGEMENT_ON_STREAK = [
  "Streak building — amazing!",
  "You're in the zone!",
] as const

export type EncouragementKind =
  | "correct"
  | "advance"
  | "milestone"
  | "streak"
  | "welcome"

function pickFrom<T extends readonly string[]>(list: T, seed: number): string {
  return list[Math.abs(seed) % list.length]
}

export function pickEncouragement(args: {
  kind: EncouragementKind
  streak?: number
  lessonPercent?: number
}): string {
  const seed =
    (args.streak ?? 0) * 7 + Math.floor(args.lessonPercent ?? 0) + args.kind.length

  switch (args.kind) {
    case "correct":
      return pickFrom(ENCOURAGEMENT_ON_CORRECT, seed)
    case "advance":
      return pickFrom(ENCOURAGEMENT_ON_ADVANCE, seed + 1)
    case "milestone":
      return pickFrom(ENCOURAGEMENT_ON_MILESTONE, seed + 2)
    case "streak":
      return pickFrom(ENCOURAGEMENT_ON_STREAK, seed + 3)
    case "welcome":
      return "You've got this — let's learn!"
    default:
      return pickFrom(ENCOURAGEMENT_ON_ADVANCE, seed)
  }
}

/** Fire encouragement when crossing 25/50/75% of lesson steps. */
export function encouragementForLessonPercent(
  prevPercent: number,
  nextPercent: number
): string | null {
  const milestones = [25, 50, 75]
  for (const m of milestones) {
    if (prevPercent < m && nextPercent >= m) {
      return pickEncouragement({ kind: "milestone", lessonPercent: m })
    }
  }
  return null
}
