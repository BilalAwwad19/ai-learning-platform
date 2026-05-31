"use client"

import type { ReactNode } from "react"
import { motion, type HTMLMotionProps } from "framer-motion"

import {
  getPremiumFadeUpVariants,
  premiumMotionClassName,
  type PremiumFadeUpOptions,
} from "@/lib/guided-step-transition"
import { cn } from "@/lib/utils"

type PremiumFadeUpProps = PremiumFadeUpOptions &
  Omit<HTMLMotionProps<"div">, "initial" | "animate" | "exit"> & {
    children: ReactNode
    className?: string
  }

/** Fade + 5px lift; opacity/transform only — no layout animation. */
export function PremiumFadeUp({
  children,
  className,
  delay,
  ...rest
}: PremiumFadeUpProps) {
  const variants = getPremiumFadeUpVariants({ delay })

  return (
    <motion.div
      initial={variants.initial}
      animate={variants.animate}
      exit={variants.exit}
      className={cn(premiumMotionClassName, className)}
      {...rest}
    >
      {children}
    </motion.div>
  )
}
