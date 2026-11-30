import Anthropic from '@anthropic-ai/sdk'

let client: Anthropic | null = null

/** Null when no key is configured: the application then runs without any external AI call. */
export function useAnthropic(): Anthropic | null {
  if (!process.env.ANTHROPIC_API_KEY) return null
  client ??= new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })
  return client
}

export const aiModel = (): string => process.env.AI_MODEL || 'claude-opus-5-5'

/** Concatenated text blocks of a response (thinking and tool blocks are skipped). */
export function textOf(content: Anthropic.ContentBlock[]): string {
  return content
    .filter((block): block is Anthropic.TextBlock => block.type === 'text')
    .map((block) => block.text)
    .join('')
    .trim()
}
