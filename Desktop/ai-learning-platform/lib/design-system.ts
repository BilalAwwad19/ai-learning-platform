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
  shadow: {
    card: "shadow-sm",
    elevated: "shadow-md",
  },
  typography: {
    pageTitle: "text-2xl font-bold tracking-tight",
    sectionTitle: "text-xl font-semibold tracking-tight",
    cardTitle: "text-lg font-semibold leading-snug",
    subsectionTitle: "text-base font-semibold leading-snug",
    lessonTitle: "text-sm font-medium leading-snug",
    body: "text-sm sm:text-base leading-relaxed",
    description: "text-sm text-muted-foreground leading-relaxed",
    caption: "text-xs text-muted-foreground",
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
    iconBox: "flex size-10 shrink-0 items-center justify-center rounded-lg",
    iconBoxLg: "flex size-12 shrink-0 items-center justify-center rounded-lg",
  },
  interactive: {
    listItem:
      "flex items-center gap-3 rounded-lg p-3 transition-colors duration-200 hover:bg-secondary/80",
    listItemActive: "bg-primary/10 border border-primary/20",
  },
} as const
