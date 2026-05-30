"use client"

import { cn } from "@/lib/utils"

interface ProgressBarProps {
  value: number
  className?: string
  showLabel?: boolean
  size?: "sm" | "md" | "lg"
  /** Stronger fill for in-progress emphasis (e.g. course cards). */
  emphasis?: boolean
}

export function ProgressBar({
  value,
  className,
  showLabel = false,
  size = "md",
  emphasis = false,
}: ProgressBarProps) {
  const heights = {
    sm: "h-1",
    md: "h-2",
    lg: "h-2.5",
  }

  const clamped = Math.min(100, Math.max(0, value))

  return (
    <div className={cn("w-full", className)}>
      <div
        className={cn(
          "w-full overflow-hidden rounded-full",
          emphasis ? "bg-primary/15" : "bg-secondary",
          heights[size]
        )}
      >
        <div
          className={cn(
            "h-full rounded-full transition-all duration-500 ease-out",
            emphasis
              ? "bg-gradient-to-r from-primary to-primary/75"
              : "bg-primary"
          )}
          style={{ width: `${clamped}%` }}
        />
      </div>
      {showLabel && (
        <p className="text-xs text-muted-foreground mt-1">{value}% complete</p>
      )}
    </div>
  )
}
