import type { TutorModelCompleter } from '@/lib/ai-tutor/ai-controller'
import { getOpenAiApiKey, getOpenAiModel } from '@/lib/server-env'

/**
 * OpenAI adapter for {@link runStructuredTutorTurn}.
 * Throws on missing key or HTTP failures — `/api/ai/tutor` catches and applies {@link buildFallbackStructuredTurn}.
 */
export function createStructuredTutorOpenAICompleter(): TutorModelCompleter {
  return async (messages) => {
    const apiKey = getOpenAiApiKey()
    if (!apiKey) {
      throw new Error('OPENAI_API_KEY is not configured')
    }

    const model = getOpenAiModel()
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model,
        messages,
        max_tokens: 900,
        temperature: 0.2,
        response_format: { type: 'json_object' },
      }),
    })

    if (!response.ok) {
      const text = await response.text()
      console.error('[openai-completer] HTTP error', {
        status: response.status,
        model,
        bodyPreview: text.slice(0, 500),
      })
      throw new Error(`OpenAI error ${response.status}: ${text.slice(0, 500)}`)
    }

    const data = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>
    }
    const content = data.choices?.[0]?.message?.content
    if (!content?.trim()) {
      throw new Error('OpenAI returned empty content')
    }
    return content
  }
}
