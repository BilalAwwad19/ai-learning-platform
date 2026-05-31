"use client"

import { cn } from "@/lib/utils"

const PHASES = [
  { key: "question", label: "Question" },
  { key: "answer", label: "Your answer" },
  { key: "feedback", label: "Feedback" },
  { key: "explanation", label: "Explain" },
  { key: "next", label: "Next" },
] as const

export function TutorCoachingCycleRail({
  activePhase = "feedback",
  className,
}: {
  activePhase?: "question" | "answer" | "feedback" | "explanation" | "next"
  className?: string
}) {
  const activeIndex = PHASES.findIndex((p) => p.key === activePhase)

  return (
    <nav
      aria-label="Coaching cycle"
      className={cn(
        "flex flex-wrap items-center gap-1 text-[10px] font-medium uppercase tracking-wider text-muted-foreground",
        className
      )}
    >
      {PHASES.map((phase, index) => {
        const done = index < activeIndex
        const active = index === activeIndex
        return (
          <span key={phase.key} className="flex items-center gap-1">
            {index > 0 ? (
              <span className="text-border" aria-hidden>
                →
              </span>
            ) : null}
            <span
              className={cn(
                "rounded-full px-2 py-0.5",
                done && "bg-primary/10 text-primary",
                active && "bg-primary/15 text-primary ring-1 ring-primary/25",
                !done && !active && "opacity-60"
              )}
            >
              {phase.label}
            </span>
          </span>
        )
      })}
    </nav>
  )
}
