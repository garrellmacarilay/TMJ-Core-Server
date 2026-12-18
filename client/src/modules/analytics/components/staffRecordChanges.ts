import type { StaffRecordData } from '@/modules/employees/api/hr.api'

const numbers = new Set(['height', 'weight', 'number_of_children', 'from_year', 'to_year'])

/** Form field names are section.field or section.index.field. Only send changes, never replace a history. */
export function staffRecordChanges(source: StaffRecordData, form: FormData) {
  const patch: Record<string, unknown> = {}
  for (const section of ['profile', 'personal_information', 'government_identifiers', 'educational_background', 'employment_history', 'deployment'] as const) {
    const original = source[section]
    const multiple = Array.isArray(original)
    const rows = multiple ? original : [original]
    const updates: Record<string, unknown>[] = []
    for (const [index, row] of rows.entries()) {
      const prefix = multiple ? `${section}.${index}.` : `${section}.`
      const changes: Record<string, unknown> = {}
      for (const [key, raw] of form) {
        if (!key.startsWith(prefix) || typeof raw !== 'string') continue
        const field = key.slice(prefix.length)
        const previous = (row as Record<string, unknown> | null)?.[field]
        const value = raw.trim()
        if (value === String(previous ?? '').replace(/\r\n?/g, '\n').trim()) continue
        if (section === 'government_identifiers') changes[field] = value
        else if (!value) changes[field] = null
        else if (numbers.has(field)) changes[field] = Number(value)
        else if (field === 'graduated') changes[field] = value === 'true'
        else changes[field] = value
      }
      if (!Object.keys(changes).length) continue
      if (multiple || section === 'deployment') {
        if (!row || !('id' in row) || !row.id) throw new Error('Reopen the record to refresh its linked data.')
        changes.id = row.id
      }
      updates.push(changes)
    }
    if (updates.length) patch[section] = multiple ? updates : updates[0]
  }
  return patch
}
