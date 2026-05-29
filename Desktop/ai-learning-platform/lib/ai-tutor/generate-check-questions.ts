import 'server-only'

import { getOpenAiApiKey, getOpenAiModel } from '@/lib/server-env'

/**
 * Generates check-your-understanding questions from real lesson content via OpenAI.
 * Returns null when AI is unavailable — callers must show an error UI, not fake questions.
 */

export async function generateCheckQuestionsFromLesson(args: {
  lessonTitle: string
  lessonContent: string
  maxQuestions?: number
}): Promise<string[] | null> {
  const apiKey = getOpenAiApiKey()
  if (!apiKey) return null

  const max = args.maxQuestions ?? 3
  const excerpt = args.lessonContent.trim().slice(0, 12000)
  if (!excerpt) return null

  try {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: getOpenAiModel(),
        messages: [
          {
            role: 'system',
            content: `You create quiz questions strictly from the provided lesson text. Output ONLY a JSON array of ${max} strings. Each string is one question (conceptual, small coding exercise, or reflection) grounded in the lesson. Do not invent topics absent from the lesson.`,
          },
          {
            role: 'user',
            content: `Lesson title: ${args.lessonTitle}\n\nLesson content:\n${excerpt}`,
          },
        ],
        max_tokens: 600,
        temperature: 0.3,
      }),
    })

    if (!response.ok) {
      console.error(
        '[generate-check-questions] OpenAI error:',
        await response.text()
      )
      return null
    }

    const data = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>
    }
    const raw = data.choices?.[0]?.message?.content?.trim()
    if (!raw) return null

    const fence = raw.match(/^```(?:json)?\s*([\s\S]*?)```$/im)
    const candidate = fence ? fence[1].trim() : raw
    const start = candidate.indexOf('[')
    const end = candidate.lastIndexOf(']')
    if (start === -1 || end === -1) return null

    const parsed = JSON.parse(candidate.slice(start, end + 1)) as unknown
    if (!Array.isArray(parsed)) return null

    const questions = parsed
      .filter((q): q is string => typeof q === 'string' && q.trim().length > 8)
      .map((q) => q.trim())
      .slice(0, max)

    return questions.length > 0 ? questions : null
  } catch (e) {
    console.error('[generate-check-questions] failed:', e)
    return null
  }
}
