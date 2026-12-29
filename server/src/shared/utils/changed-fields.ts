const text = (value: unknown) => (value === null || value === undefined || value === '' ? null : String(value))
const differs = (before: any, after: Record<string, unknown>) =>
  Object.keys(after).filter((key) => key !== 'id' && text(before?.[key]) !== text(after[key]))

/**
 * Names of the fields a correction changes, for audit rows that must not hold the personal values themselves.
 * Objects give `section.field`; lists of rows (education, employment) give the section name only.
 */
export function changedFields(before: Record<string, any>, after: Record<string, any>): string[] {
  return Object.entries(after).flatMap(([section, value]) => {
    if (!value) return []
    if (!Array.isArray(value)) return differs(before[section], value).map((field) => `${section}.${field}`)
    const rows: any[] = before[section] ?? []
    const same = rows.length === value.length
      && value.every((row) => rows.some((old) => old.id === row.id && differs(old, row).length === 0))
    return same ? [] : [section]
  })
}
