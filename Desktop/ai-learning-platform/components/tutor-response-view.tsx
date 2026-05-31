'use client'

import { Bot, User } from 'lucide-react'
import { motion } from 'framer-motion'

import { PremiumFadeUp } from '@/components/premium-fade-up'
import { coachSectionClass, ds } from '@/lib/design-system'
import {
  getPremiumFadeUpVariants,
  guidedStepEase,
  GUIDED_STEP_FADE_DURATION_S,
  premiumMotionClassName,
  premiumStaggerDelay,
} from '@/lib/guided-step-transition'
import {
  buildTutorUIState,
  type TutorCoachPresentationInput,
  type TutorFormattedBlock,
} from '@/lib/tutor/tutor-feedback-presenter'
import { cn } from '@/lib/utils'

const TUTOR_NAME = 'Your tutor'

function BlockBody({
  block,
  index,
}: {
  block: TutorFormattedBlock
  index: number
}) {
  if (block.id === 'encouragement') {
    return (
      <motion.p
        initial={{ opacity: 0, y: 4 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{
          delay: premiumStaggerDelay(index, 0.05) + 0.08,
          duration: GUIDED_STEP_FADE_DURATION_S,
          ease: guidedStepEase,
        }}
        className={cn(
          'text-sm font-medium leading-relaxed text-primary',
          premiumMotionClassName
        )}
      >
        {block.body}
      </motion.p>
    )
  }

  if (block.id === 'explanation') {
    return (
      <motion.div
        initial={{ opacity: 0, y: 5 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{
          delay: premiumStaggerDelay(index, 0.05),
          duration: GUIDED_STEP_FADE_DURATION_S,
          ease: guidedStepEase,
        }}
        className={cn('rounded-lg bg-muted/25 px-3 py-3 md:px-4', premiumMotionClassName)}
      >
        <p className={ds.typography.labelCaps}>{block.title}</p>
        <p className="mt-2 text-sm leading-relaxed text-foreground/95 whitespace-pre-wrap">
          {block.body}
        </p>
      </motion.div>
    )
  }

  if (block.id === 'correction') {
    return (
      <motion.div
        initial={{ opacity: 0, y: 5 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{
          delay: premiumStaggerDelay(index, 0.05),
          duration: GUIDED_STEP_FADE_DURATION_S,
          ease: guidedStepEase,
        }}
        className={cn(
          coachSectionClass('warning'),
          'border-amber-500/20',
          premiumMotionClassName
        )}
      >
        <p className={cn(ds.typography.labelCaps, 'text-amber-900/80 dark:text-amber-200/90')}>
          {block.title}
        </p>
        <p className="mt-1.5 text-sm leading-relaxed whitespace-pre-wrap">{block.body}</p>
      </motion.div>
    )
  }

  if (block.id === 'hint') {
    return (
      <motion.div
        initial={{ opacity: 0, y: 5 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{
          delay: premiumStaggerDelay(index, 0.05),
          duration: GUIDED_STEP_FADE_DURATION_S,
          ease: guidedStepEase,
        }}
        className={cn(
          ds.surface.calloutDashed,
          ds.learning.panelPadCompact,
          premiumMotionClassName
        )}
      >
        <p className={ds.typography.labelCaps}>{block.title}</p>
        <p className="mt-1.5 text-sm leading-relaxed whitespace-pre-wrap">{block.body}</p>
      </motion.div>
    )
  }

  if (block.id === 'next_step') {
    return (
      <motion.div
        initial={{ opacity: 0, y: 5 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{
          delay: premiumStaggerDelay(index, 0.05),
          duration: GUIDED_STEP_FADE_DURATION_S,
          ease: guidedStepEase,
        }}
        className={cn(coachSectionClass('action'), premiumMotionClassName)}
      >
        <p className={ds.typography.labelCaps}>{block.title}</p>
        <p className="mt-1.5 text-sm leading-relaxed">{block.body}</p>
      </motion.div>
    )
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 5 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        delay: premiumStaggerDelay(index, 0.05),
        duration: GUIDED_STEP_FADE_DURATION_S,
        ease: guidedStepEase,
      }}
      className={premiumMotionClassName}
    >
      <p className={ds.typography.labelCaps}>{block.title}</p>
      <p className="mt-1.5 text-sm leading-relaxed whitespace-pre-wrap">{block.body}</p>
    </motion.div>
  )
}

export function TutorResponseView({
  presentation,
  userAnswer,
  score,
  className,
  recentPhrases,
}: {
  presentation: TutorCoachPresentationInput
  userAnswer?: string
  score?: number
  className?: string
  recentPhrases?: string[]
}) {
  const ui = buildTutorUIState(presentation, { recentPhrases })

  const visibleBlocks = ui.formatted.blocks.filter((b) => b.id !== 'question')
  const hasCoachContent =
    Boolean(ui.headline?.trim()) ||
    visibleBlocks.some((block) => Boolean(block.body?.trim()))
  const headline =
    ui.headline?.trim() ||
    (hasCoachContent ? 'Tutor feedback' : 'Feedback will appear here')
  const userBubbleMotion = getPremiumFadeUpVariants({ delay: 0.04 })

  return (
    <PremiumFadeUp className={cn(ds.learning.stack, className)}>
      {presentation.question?.trim() ? (
        <PremiumFadeUp
          delay={0.02}
          className={cn(ds.surface.calloutDashed, ds.learning.panelPadCompact, 'opacity-80')}
        >
          <p className={ds.typography.labelCaps}>Prompt</p>
          <p className="mt-1 text-sm leading-relaxed text-foreground/90">
            {presentation.question}
          </p>
        </PremiumFadeUp>
      ) : null}

      {userAnswer?.trim() ? (
        <motion.div
          className={cn('flex justify-end', ds.learning.messageRow, premiumMotionClassName)}
          initial={userBubbleMotion.initial}
          animate={userBubbleMotion.animate}
        >
          <div className={ds.learning.bubbleUser}>
            <p className="whitespace-pre-wrap break-words text-sm">{userAnswer.trim()}</p>
          </div>
          <div className={cn(ds.learning.avatar, ds.learning.avatarUser)} aria-hidden>
            <User className="h-4 w-4 text-primary" />
          </div>
        </motion.div>
      ) : null}

      <div className={cn('flex', ds.learning.messageRow)}>
        <div className={cn(ds.learning.avatar, ds.learning.avatarTutor)} aria-hidden>
          <Bot className="h-4 w-4 text-primary" />
        </div>
        <PremiumFadeUp delay={0.06} className="min-w-0 flex-1">
          <div className={ds.learning.coachPanel}>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <p className={cn(ds.typography.labelCaps, 'text-primary')}>{TUTOR_NAME}</p>
                <p className="mt-0.5 text-base font-semibold leading-snug text-foreground">
                  {headline}
                </p>
              </div>
              {typeof score === 'number' ? (
                <span className={ds.learning.scoreBadge}>{score}/10</span>
              ) : null}
            </div>

            {hasCoachContent ? (
              <div className={cn(ds.learning.stackTight, 'mt-4')}>
                {visibleBlocks.map((block, index) => (
                  <BlockBody key={block.id} block={block} index={index} />
                ))}
              </div>
            ) : (
              <p className="mt-4 text-sm text-muted-foreground leading-relaxed">
                Read the prompt above and try a short answer — your tutor will respond after you submit.
              </p>
            )}
          </div>
        </PremiumFadeUp>
      </div>
    </PremiumFadeUp>
  )
}
