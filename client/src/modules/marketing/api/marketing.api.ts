import { z } from 'zod'

const API_BASE = import.meta.env?.VITE_API_URL || '/api'

const faqAnswersSchema = z.object({
  requirements: z.string().min(1),
  age: z.string().min(1),
  location: z.string().min(1),
  walkIn: z.string().min(1),
})

export async function fetchFaqAnswers({ signal }: { signal: AbortSignal }) {
  const response = await fetch(`${API_BASE}/public/faqs`, { signal })
  if (!response.ok) throw new Error('Unable to load answers. Please try again.')
  return faqAnswersSchema.parse(await response.json())
}
