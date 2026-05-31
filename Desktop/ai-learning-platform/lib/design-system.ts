/**
 * Shared design tokens for layout, typography, radius, and elevation.
 * Import into components — do not duplicate magic class strings.
 */

export const ds = {
  radius: {
    sm: "rounded-md",
    md: "rounded-lg",
    lg: "rounded-xl",
    full: "rounded-full",
  },
  border: {
    default: "border-border/60",
    subtle: "border-border/50",
    strong: "border-border",
  },
  shadow: {
    card: "shadow-sm",
    elevated: "shadow-md",
    none: "shadow-none",
  },
  transition: {
    colors: "transition-colors duration-200",
    all: "transition-all duration-200",
  },
  /** Subtle enter animation for route content (reduces layout shift feel). */
  pageEnter: "animate-in fade-in-0 duration-300 fill-mode-both",
  skeleton: "rounded-md bg-muted animate-pulse",
  /** Primary CTA sizing across dashboard surfaces */
  buttonPrimary: "h-9 px-4",
  buttonSecondary: "h-9 px-4",
  typography: {
    pageTitle: "text-2xl font-bold tracking-tight",
    sectionTitle: "text-xl font-semibold tracking-tight",
    cardTitle: "text-lg font-semibold leading-snug",
    subsectionTitle: "text-base font-semibold leading-snug",
    lessonTitle: "text-sm font-medium leading-snug",
    body: "text-sm sm:text-base leading-relaxed",
    description: "text-sm text-muted-foreground leading-relaxed",
    caption: "text-xs text-muted-foreground",
    labelCaps: "text-[11px] font-semibold uppercase tracking-wider text-muted-foreground",
    stat: "text-2xl font-bold tabular-nums tracking-tight",
    statLabel: "text-sm font-medium text-muted-foreground",
  },
  spacing: {
    page: "p-4 md:p-6",
    pageStack: "space-y-6",
    sectionStack: "space-y-4",
    grid: "gap-4",
    gridCards: "gap-4 md:gap-6",
    cardBody: "p-6",
    cardBodyCompact: "p-4",
    formStack: "space-y-4",
    formField: "space-y-2",
  },
  surface: {
    card: "rounded-xl border border-border/60 bg-card shadow-sm",
    cardMuted: "rounded-xl border border-border/60 bg-card/80 shadow-sm",
    cardInteractive:
      "rounded-xl border border-border/60 bg-card shadow-sm transition-all duration-200 hover:border-primary/40 hover:shadow-md",
    inset: "rounded-lg bg-muted/40",
    insetBordered: "rounded-lg border border-border/60 bg-background/70",
    insetSoft: "rounded-lg border border-border/60 bg-muted/30",
    calloutDashed:
      "rounded-lg border border-dashed border-border/60 bg-background/60",
    celebration:
      "rounded-xl border border-primary/25 bg-gradient-to-b from-primary/10 via-background to-background shadow-sm",
    iconBox: "flex size-10 shrink-0 items-center justify-center rounded-lg",
    iconBoxLg: "flex size-12 shrink-0 items-center justify-center rounded-lg",
  },
  interactive: {
    listItem:
      "flex items-center gap-3 rounded-lg p-3 transition-colors duration-200 hover:bg-secondary/80",
    listItemActive: "bg-primary/10 border border-primary/20",
    chip:
      "inline-flex items-center rounded-full px-3 py-1.5 text-xs font-medium transition-colors duration-200",
    chipSecondary:
      "bg-secondary text-secondary-foreground hover:bg-secondary/80 disabled:opacity-50",
  },
  alert: {
    destructive:
      "rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive",
    warning:
      "rounded-lg border border-amber-500/35 bg-amber-500/5 px-3 py-2 text-sm text-amber-900 dark:text-amber-100",
  },
  /** Guided lessons, tutor coach, and lesson chat */
  learning: {
    stack: "space-y-4",
    stackTight: "space-y-2",
    stackLoose: "space-y-6 md:space-y-8",
    gutter: "px-4 md:px-6",
    panelPad: "px-4 py-4 md:px-5 md:py-5",
    panelPadCompact: "px-3.5 py-3",
    headerBar:
      "border-b border-border/60 bg-background/95 backdrop-blur-sm",
    footerBar: "border-t border-border/60 bg-background",
    footerPad: "px-4 py-4 md:px-6",
    chatStack: "space-y-4",
    messageRow: "flex gap-2.5",
    avatar:
      "flex h-8 w-8 shrink-0 items-center justify-center rounded-full ring-1 ring-border/50",
    avatarUser: "bg-primary/15",
    avatarTutor: "bg-muted/80",
    bubbleUser:
      "max-w-[min(100%,28rem)] rounded-xl rounded-br-sm bg-primary px-3.5 py-2.5 text-sm leading-relaxed text-primary-foreground shadow-sm",
    bubbleTutor:
      "max-w-[min(100%,28rem)] rounded-xl rounded-bl-sm border border-border/60 bg-muted/30 px-3.5 py-2.5 text-sm leading-relaxed text-foreground shadow-sm",
    coachPanel:
      "rounded-xl rounded-bl-sm border border-border/60 bg-muted/30 px-3.5 py-3 shadow-sm",
    coachSection: "rounded-lg border px-3.5 py-3 text-sm leading-relaxed",
    coachTone: {
      success: "border-emerald-500/25 bg-emerald-500/[0.06]",
      warning: "border-amber-500/25 bg-amber-500/[0.06]",
      neutral: "border-border/60 bg-muted/25",
      action: "border-primary/20 bg-primary/[0.04]",
    },
    progressStack: "space-y-2",
    progressLabelRow: "flex items-center justify-between gap-2 text-xs",
    scoreBadge:
      "rounded-full bg-background/80 px-2 py-0.5 text-[11px] font-medium tabular-nums text-muted-foreground ring-1 ring-border/60",
    stageShell: "rounded-xl border shadow-sm",
  },
} as const

export type CoachTone = keyof typeof ds.learning.coachTone

export function coachSectionClass(tone: CoachTone): string {
  return `${ds.learning.coachSection} ${ds.learning.coachTone[tone]}`
}
