// US-3.9: Master List CSV export.
//
// RFC 4180 escaping + a UTF-8 BOM so Excel opens the file with correct
// encoding on Windows (the agency's environment). The BOM is stripped
// automatically by non-Excel consumers that decode as UTF-8.

/** Escape one CSV field: quote when the value contains a quote, comma,
 *  newline, or leading/trailing whitespace; double any embedded quotes.
 *  Values beginning with = + - @ or a tab are spreadsheet formulas — prefix a
 *  single quote so Excel/LibreOffice render them as text instead of executing
 *  them when an exported master list is opened (CSV formula injection). */
function escapeField(value: unknown): string {
  let str = value === null || value === undefined ? '' : String(value)
  if (/^[=+\-@\t]/.test(str)) {
    str = `'${str}`
  }
  if (/[",\r\n]|\s$|^\s/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`
  }
  return str
}

/**
 * Build and download a CSV file from row objects.
 *
 * @param filename - Download name (a .csv suffix is appended when missing).
 * @param headers - Column labels, in output order.
 * @param rows - Row objects; `pick` maps each row to the header-ordered cells.
 */
export function downloadCsv<T>(
  filename: string,
  headers: string[],
  rows: T[],
  pick: (row: T) => unknown[]
): void {
  const lines = [
    headers.map(escapeField).join(','),
    ...rows.map((row) => pick(row).map(escapeField).join(',')),
  ]
  // CRLF line endings per RFC 4180; ﻿ is the UTF-8 BOM Excel expects.
  const csv = '﻿' + lines.join('\r\n') + '\r\n'

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename.endsWith('.csv') ? filename : `${filename}.csv`
  a.click()
  URL.revokeObjectURL(url)
}