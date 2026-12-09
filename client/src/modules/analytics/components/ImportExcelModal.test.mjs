import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const read = (file) => readFileSync(new URL(file, import.meta.url), 'utf8')
const modal = read('./ImportExcelModal.tsx')
const records = read('./DeploymentRecords.tsx')

test('the modal works in two steps: Check file first, Import only after a clean check', () => {
  assert.match(modal, /usePreviewEmployeeImport\(\)/)
  assert.match(modal, /useCommitEmployeeImport\(\)/)
  // The Import button exists only when a preview is clean and would change something.
  assert.match(modal, /preview && !problems && changes > 0 \? \(\s*<button type="button" onClick=\{runImport\}/)
  // What is imported is the previewed file, identified by its checksum.
  assert.match(modal, /commit\.mutate\(\s*\{ file, sha256: preview\.sha256 \}/)
  // Choosing another file discards the old preview.
  assert.match(modal, /const choose = [\s\S]*?setPreview\(null\)/)
})

test('problems are listed with row, Employee No and message, and nothing is imported', () => {
  assert.match(modal, /Nothing was imported\. Fix the rows below in Excel and check the file again\./)
  assert.match(modal, /<th[^>]*>Row<\/th><th[^>]*>Employee No<\/th><th[^>]*>Problem<\/th>/)
  assert.match(modal, /problems\.error_count > problems\.errors\.length/)
  assert.match(modal, /role="alert"/)
})

test('the file is checked in the browser first and the template can be downloaded', () => {
  assert.match(modal, /validateImportFile\(chosen\)/)
  assert.match(modal, /accept="\.xlsx,application\/vnd\.openxmlformats-officedocument\.spreadsheetml\.sheet"/)
  assert.match(modal, /downloadEmployeeImportTemplate\(\)/)
  assert.match(modal, /'Download template'/)
})

test('the modal cannot be closed while a request is running, and resets when closed', () => {
  assert.match(modal, /const close = \(\) => \{\s*if \(busy\) return\s*reset\(\)\s*onClose\(\)/)
  assert.match(modal, /disabled=\{busy\}/)
})

test('the icons are inline SVG and a successful import tells the page what changed', () => {
  assert.equal((modal.match(/<svg aria-hidden="true"/g) ?? []).length, 2)
  assert.doesNotMatch(modal, /<img /)
  assert.match(modal, /onImported\(outcome\)/)
})

test('Import Excel is offered to HR Staff only, and the modal is not even rendered for other roles', () => {
  assert.match(records, /portalRole === 'HR Staff' && \(\s*<button\s+type="button"\s+onClick=\{\(\) => setShowImport\(true\)\}[\s\S]*?Import Excel/)
  assert.match(records, /portalRole === 'HR Staff' && \(\s*<ImportExcelModal/)
  assert.equal((records.match(/Import Excel/g) ?? []).length, 1, 'the one button label, nowhere else')
  // Header order for HR Staff: Archived, View Client Factory, Import Excel, + Add Record.
  const order = ['>\n                  Archived\n', 'View Client Factory\n', 'Import Excel\n', '+ Add Record'].map((s) => records.indexOf(s))
  assert.ok(order.every((n) => n > 0) && [...order].sort((a, b) => a - b).join() === order.join(), `header order wrong: ${order}`)
  assert.match(records, /Import complete: \$\{outcome\.created\} added, \$\{outcome\.updated\} updated/)
})
