const API_BASE = import.meta.env?.VITE_API_URL || '/api'

const FAQ_KEYS = ['requirements', 'age', 'location', 'walkIn'] as const
type FaqAnswers = Record<(typeof FAQ_KEYS)[number], string>

// A plain check instead of a zod schema: the landing page is the first thing visitors load and
// zod would add ~25 KB (gzipped) of JavaScript just to verify four non-empty strings.
function parseFaqAnswers(data: unknown): FaqAnswers {
  const record = (typeof data === 'object' && data !== null ? data : {}) as Record<string, unknown>
  for (const key of FAQ_KEYS) {
    if (typeof record[key] !== 'string' || record[key] === '') throw new Error(`Invalid FAQ answer: ${key}`)
  }
  return Object.fromEntries(FAQ_KEYS.map((key) => [key, record[key]])) as FaqAnswers
}

export async function fetchFaqAnswers({ signal }: { signal: AbortSignal }) {
  const response = await fetch(`${API_BASE}/public/faqs`, { signal })
  if (!response.ok) throw new Error('Unable to load answers. Please try again.')
  return parseFaqAnswers(await response.json())
}
