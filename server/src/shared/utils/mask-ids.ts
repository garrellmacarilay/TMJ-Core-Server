const ID_KEYS = ['sss_number', 'philhealth_number', 'pagibig_number', 'tin_number'] as const

/** Show only the last 4 characters of a government ID (never the full value). */
export function maskId(value: unknown): string | null {
  if (value === null || value === undefined || value === '') return null
  const text = String(value)
  return `****${text.slice(-4)}`
}

/**
 * Copy of an object with the four government-ID fields masked, for audit rows,
 * logs, and previews. Other keys pass through unchanged; null/undefined stay as-is.
 */
export function maskGovernmentIds<T extends Record<string, unknown> | null | undefined>(input: T): T {
  if (!input) return input
  const out: Record<string, unknown> = { ...input }
  for (const key of ID_KEYS) {
    if (key in out) out[key] = maskId(out[key])
  }
  return out as T
}
