import 'server-only'

/**
 * Read OpenAI API key at request/runtime only.
 * Uses bracket access so Next.js/Turbopack does not inline `undefined` at build time.
 */
export function getOpenAiApiKey(): string | undefined {
  const value = process.env['OPENAI_API_KEY']
  if (typeof value !== 'string') return undefined
  const trimmed = value.trim()
  return trimmed.length > 0 ? trimmed : undefined
}

export function isOpenAiConfigured(): boolean {
  return Boolean(getOpenAiApiKey())
}

export function getOpenAiModel(): string {
  const model = process.env['OPENAI_MODEL']
  return typeof model === 'string' && model.trim()
    ? model.trim()
    : 'gpt-4o-mini'
}
