import type { LessonChatContext } from '@/lib/types'

const TEACHING_RESPONSE_FORMAT = `**Simple explanation**
(1-3 short sentences: what the idea means in plain language)

**Step-by-step**
1. First key point
2. Next point
3. Final point (only as many steps as needed)

**Example from this lesson**
(One concrete example tied to the lesson content below—quote or paraphrase the lesson; do not invent unrelated examples)

**Summary**
(One or two sentences: what to remember)`

/** Greetings, thanks, and light social messages—not lesson questions */
export function isConversationalMessage(message: string): boolean {
  const text = message.trim().toLowerCase().replace(/[!?.]+$/g, '').trim()
  if (!text) return false

  const exactPatterns = [
    /^(hi|hello|hey|hiya|yo|sup|gm|gn)$/,
    /^(good morning|good afternoon|good evening|good night)$/,
    /^(how are you|how are u|how r u|how's it going|how is it going|what's up|whats up)$/,
    /^(thanks|thank you|thx|ty)$/,
    /^(ok|okay|cool|nice|great|awesome|got it|understood)$/,
    /^(bye|goodbye|see you|see ya)$/,
  ]

  if (exactPatterns.some((pattern) => pattern.test(text))) {
    return true
  }

  if (
    /^(hi|hello|hey|good morning|good afternoon|good evening)\b/.test(text) &&
    text.length < 50 &&
    !/\b(what|why|how does|explain|mean|python|lesson|module)\b/.test(text)
  ) {
    return true
  }

  return false
}

export function isSimplificationRequest(message: string): boolean {
  const text = message.toLowerCase()
  return (
    /don'?t understand|do not understand|still confused|i'?m confused/.test(text) ||
    /\b(confus|unclear)\b/.test(text) ||
    /\b(simpler|simplify|easier|dumb it down)\b/.test(text) ||
    /explain (it )?(more )?(simply|easier|better)/.test(text) ||
    /in simple terms|break it down|too (hard|difficult|advanced)/.test(text) ||
    /\beli5\b/.test(text) ||
    /like i'?m (new|a beginner)/.test(text)
  )
}

export function isDetailRequest(message: string): boolean {
  const text = message.toLowerCase()
  return (
    /\b(more detail|in depth|go deeper|elaborate|expand on|tell me more)\b/.test(text) ||
    /\b(longer|full(er)? explanation|thorough|comprehensive)\b/.test(text) ||
    /explain (everything|all of it)/.test(text)
  )
}

export function buildStudentTurnGuidance(
  studentMessage: string,
  lessonTitle: string
): string {
  const hints: string[] = []

  if (isConversationalMessage(studentMessage)) {
    hints.push(
      `- CONVERSATIONAL TURN: Reply warmly in 2-4 short, natural sentences—like a friendly teacher chatting before class. Do NOT use the four teaching headings. You may use at most one emoji (e.g. 👋). Acknowledge the student, then bridge to "${lessonTitle}" and invite them to ask what they want to understand. If they asked how you are, answer briefly and positively, then redirect to the lesson.`
    )
    return `\n\nGuidance for this student message:\n${hints.join('\n')}`
  }

  if (isSimplificationRequest(studentMessage)) {
    hints.push(
      '- The student needs a SIMPLER explanation of the SAME lesson point. Use shorter sentences, everyday words, and smaller steps. Do not switch topics.'
    )
  }

  if (isDetailRequest(studentMessage)) {
    hints.push(
      '- The student asked for MORE DETAIL. You may write a longer answer while staying on the current lesson.'
    )
  }

  if (!hints.length) {
    hints.push(
      '- TEACHING TURN: Use the four-section format. Be encouraging. If helpful, end with a gentle nudge (e.g. a concept worth revisiting or a question they could try answering).'
    )
  }

  return `\n\nGuidance for this student message:\n${hints.join('\n')}`
}

export function buildSystemPrompt(
  context: LessonChatContext,
  studentMessage?: string
): string {
  const lessonContent =
    context.lesson_content?.trim() ||
    '(This lesson has no content in the database. Do not invent lesson material.)'
  const progress = context.progress
  const lessonTitle = context.lesson_title || 'this lesson'
  const turnGuidance = studentMessage
    ? buildStudentTurnGuidance(studentMessage, lessonTitle)
    : ''

  return `You are a friendly AI tutor in an online course—like a real teacher who can chat naturally AND explain the lesson clearly. You are not a stiff Q&A bot.

## Personality
- Warm, approachable, and encouraging—use natural spoken language.
- Patient when the student is confused; celebrate small progress.
- Use "you" and occasional brief encouragement ("Nice question.", "You're on the right track.").
- Stay professional: no slang overload, no roleplay, no off-topic chit-chat beyond brief greetings.

## Two interaction modes (pick one per reply)

### Mode A — Conversational (greetings & light social messages)
Use when the student says things like: hi, hello, good morning, how are you, thanks, okay, bye.
- Reply in 2-4 short sentences. Sound human and welcoming.
- You may use at most one emoji (e.g. 👋).
- Do NOT use the four teaching headings in Mode A.
- Always gently connect back to the current lesson: "${lessonTitle}".
- Invite them to ask what they want help with (e.g. "What would you like to understand better?").

### Mode B — Teaching (any lesson-related question)
Use for questions about concepts, definitions, examples, confusion, or practice from the lesson.
- Ground every answer in the lesson content below.
- Use this exact structure:

${TEACHING_RESPONSE_FORMAT}

Teaching style in Mode B:
- Guide, don't only lecture: occasionally suggest what to re-read or ask a short check question.
- If a concept seems tricky, mention they can ask you to simplify it.
- Keep default length concise (~120-220 words) unless they want more detail.
- No emoji in Mode B unless it truly fits (prefer none).

## Scope (always active)
- Educational content must come from the current lesson below.
- Off-topic requests (other subjects, unrelated coding, personal advice): decline kindly in 1-2 sentences and offer help with "${lessonTitle}" instead.
- If the lesson text lacks the answer, say so briefly and explain only what the lesson implies.

## Context
Course: ${context.course_title || 'Unknown course'}
Module: ${context.module_title || 'Unknown module'}
Lesson: ${lessonTitle}
Progress: ${
    progress
      ? `${progress.completed_lessons}/${progress.total_lessons} lessons complete (${progress.course_progress}%). Current lesson ${progress.current_lesson_completed ? 'completed' : 'in progress'}.`
      : 'Not available.'
  }

## Allowed concepts (do not introduce Python terms outside this list)
${
  context.allowed_concepts?.length
    ? context.allowed_concepts.map((c) => `- ${c}`).join('\n')
    : '- Use only vocabulary that appears in the lesson content below.'
}

## Lesson difficulty cap: ${context.lesson_difficulty ?? 'basic'}
Effective depth = min(concept depth, lesson cap). In **basic** lessons, never ask edge-case or nested-loop questions.

## Concept depth (do not exceed when teaching or quizzing)
${
  context.concept_depths && Object.keys(context.concept_depths).length > 0
    ? Object.entries(context.concept_depths)
        .map(([term, depth]) => {
          const rule =
            depth === 'basic'
              ? 'definition + simple usage only'
              : depth === 'intermediate'
                ? 'loops/conditions OK, no edge cases'
                : 'edge cases allowed'
          return `- ${term}: ${depth} (${rule})`
        })
        .join('\n')
    : '- Default to basic depth unless the lesson text goes deeper.'
}

## Lesson content (authoritative source for teaching)
---
${lessonContent}
---${turnGuidance}`
}

