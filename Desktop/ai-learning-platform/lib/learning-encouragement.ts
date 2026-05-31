/**
 * Short motivational copy for guided learning (cosmetic only).
 */

export const ENCOURAGEMENT_ON_CORRECT = [
  "You're doing great!",
  "Nice work — keep going!",
  "You're getting it!",
  "Strong answer!",
  "That's the idea — stay with it.",
  "Clear thinking. Onward!",
  "Love the momentum here.",
] as const

export const ENCOURAGEMENT_ON_ADVANCE = [
  "Keep going!",
  "You're on a roll!",
  "Great momentum!",
  "Step complete — onward!",
  "One more step closer.",
  "Smooth progress — next up!",
] as const

export const ENCOURAGEMENT_ON_MILESTONE = [
  "Halfway there!",
  "Almost done with this lesson!",
  "You're making real progress!",
  "Big milestone — nice pace.",
  "You're past the halfway mark!",
] as const

export const ENCOURAGEMENT_ON_STREAK = [
  "Streak building — amazing!",
  "You're in the zone!",
  "Three in a row — keep that rhythm!",
  "Consistency looks great on you.",
] as const

export const ENCOURAGEMENT_ON_PARTIAL = [
  "Close — a small tweak will do it.",
  "You're nearly there.",
  "Good direction — refine and try again.",
] as const

export type EncouragementKind =
  | 'correct'
  | 'advance'
  | 'milestone'
  | 'streak'
  | 'welcome'
  | 'partial'

function poolForKind(kind: EncouragementKind): readonly string[] {
  switch (kind) {
    case 'correct':
      return ENCOURAGEMENT_ON_CORRECT
    case 'advance':
      return ENCOURAGEMENT_ON_ADVANCE
    case 'milestone':
      return ENCOURAGEMENT_ON_MILESTONE
    case 'streak':
      return ENCOURAGEMENT_ON_STREAK
    case 'partial':
      return ENCOURAGEMENT_ON_PARTIAL
    case 'welcome':
      return [
        "You've got this — let's learn!",
        "Ready when you are — let's dive in.",
      ]
    default:
      return ENCOURAGEMENT_ON_ADVANCE
  }
}

function pickFrom<T extends readonly string[]>(
  list: T,
  seed: number
): string {
  return list[Math.abs(seed) % list.length]
}

export function pickEncouragement(args: {
  kind: EncouragementKind
  streak?: number
  lessonPercent?: number
}): string {
  const seed =
    (args.streak ?? 0) * 7 +
    Math.floor(args.lessonPercent ?? 0) +
    args.kind.length

  return pickFrom(poolForKind(args.kind), seed)
}

/** Prefer a message not shown recently (cosmetic anti-repeat). */
export function pickEncouragementUnique(
  args: {
    kind: EncouragementKind
    streak?: number
    lessonPercent?: number
  },
  recentMessages: string[] = []
): string {
  const list = poolForKind(args.kind)
  const recent = new Set(recentMessages.filter(Boolean))

  for (let offset = 0; offset < list.length; offset++) {
    const seed =
      (args.streak ?? 0) * 7 +
      Math.floor(args.lessonPercent ?? 0) +
      args.kind.length +
      offset * 13
    const candidate = pickFrom(list, seed)
    if (!recent.has(candidate)) return candidate
  }

  return pickEncouragement(args)
}

/** Fire encouragement when crossing 25/50/75% of lesson steps. */
export function encouragementForLessonPercent(
  prevPercent: number,
  nextPercent: number,
  recentMessages: string[] = []
): string | null {
  const milestones = [25, 50, 75]
  for (const m of milestones) {
    if (prevPercent < m && nextPercent >= m) {
      return pickEncouragementUnique(
        { kind: 'milestone', lessonPercent: m },
        recentMessages
      )
    }
  }
  return null
}
