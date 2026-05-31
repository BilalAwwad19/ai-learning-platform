"use client"

import { motion } from "framer-motion"

import { ds } from "@/lib/design-system"
import {
  premiumMotionClassName,
  premiumProgressTransition,
  progressBarScale,
} from "@/lib/guided-step-transition"
import { cn } from "@/lib/utils"

export function PremiumProgressBar({
  value,
  className,
  barClassName,
}: {
  /** 0–100 */
  value: number
  className?: string
  barClassName?: string
}) {
  return (
    <div
      className={cn("h-1.5 w-full overflow-hidden rounded-full bg-primary/15", className)}
      role="progressbar"
      aria-valuenow={Math.round(value)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <motion.div
        className={cn(
          "h-full w-full rounded-full bg-gradient-to-r from-primary to-primary/80",
          premiumMotionClassName,
          barClassName
        )}
        style={{ transformOrigin: "left center" }}
        initial={false}
        animate={{ scaleX: progressBarScale(value) }}
        transition={premiumProgressTransition}
      />
    </div>
  )
}
