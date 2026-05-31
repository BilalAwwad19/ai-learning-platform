'use client'

import { useEffect, useState } from 'react'
import { Bot } from 'lucide-react'
import { motion } from 'framer-motion'

import { ds } from '@/lib/design-system'
import { getPremiumFadeUpVariants, premiumMotionClassName } from '@/lib/guided-step-transition'
import { cn } from '@/lib/utils'

const SLOW_RESPONSE_MS = 20_000

export function TutorThinkingIndicator({
  message,
  className,
}: {
  message: string
  className?: string
}) {
  const [showSlowHint, setShowSlowHint] = useState(false)

  useEffect(() => {
    setShowSlowHint(false)
    const timer = window.setTimeout(() => setShowSlowHint(true), SLOW_RESPONSE_MS)
    return () => window.clearTimeout(timer)
  }, [message])

  const motionVariants = getPremiumFadeUpVariants()

  return (
    <motion.div
      className={cn('flex', ds.learning.messageRow, premiumMotionClassName, className)}
      initial={motionVariants.initial}
      animate={motionVariants.animate}
      exit={motionVariants.exit}
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      <div className={cn(ds.learning.avatar, ds.learning.avatarTutor)} aria-hidden>
        <Bot className="h-4 w-4 text-primary" />
      </div>
      <div className={cn(ds.learning.coachPanel, 'min-w-0 flex-1')}>
        <p className="text-sm font-medium text-foreground/90">{message}</p>
        {showSlowHint ? (
          <p className="mt-2 text-xs text-muted-foreground">
            Still working on your answer — this can take a little longer on slow connections.
          </p>
        ) : null}
        <div className="mt-3 flex items-center gap-1.5" aria-hidden>
          {[0, 1, 2].map((i) => (
            <motion.span
              key={i}
              className="h-1.5 w-1.5 rounded-full bg-primary/70"
              animate={{ opacity: [0.35, 1, 0.35], y: [0, -2, 0] }}
              transition={{
                duration: 0.85,
                repeat: Infinity,
                delay: i * 0.12,
                ease: 'easeInOut',
              }}
            />
          ))}
        </div>
      </div>
    </motion.div>
  )
}
