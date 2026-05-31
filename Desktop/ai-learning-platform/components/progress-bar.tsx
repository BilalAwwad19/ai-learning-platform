"use client"

import { motion } from "framer-motion"

import {
  premiumMotionClassName,
  premiumProgressTransition,
  progressBarScale,
} from "@/lib/guided-step-transition"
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
        <motion.div
          className={cn(
            "h-full w-full rounded-full",
            premiumMotionClassName,
            emphasis
              ? "bg-gradient-to-r from-primary to-primary/75"
              : "bg-primary"
          )}
          style={{ transformOrigin: "left center" }}
          initial={false}
          animate={{ scaleX: progressBarScale(clamped) }}
          transition={premiumProgressTransition}
        />
      </div>
      {showLabel ? (
        <p className="mt-1 text-xs text-muted-foreground">{value}% complete</p>
      ) : null}
    </div>
  )
}
