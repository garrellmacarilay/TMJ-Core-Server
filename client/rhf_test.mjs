import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
const schema = z.object({ name: z.string().min(1) })
const resolver = zodResolver(schema)
console.log('resolver ok:', typeof resolver)
