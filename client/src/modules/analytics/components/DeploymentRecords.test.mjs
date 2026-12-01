import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const read = (file) => readFileSync(new URL(file, import.meta.url), 'utf8')

test('Admin deployment records keeps the supplied Figma states truthful and local', () => {
  const records = read('./DeploymentRecords.tsx')
  const filters = read('./DeploymentRecordsFilterModal.tsx')
  const actions = read('./DeploymentRecordActionsMenu.tsx')
  const archive = read('./ArchiveWorkerModal.tsx')
  const extension = read('./ExtendContractModal.tsx')
  const sources = [records, filters, actions, archive, extension].join('\n')

  assert.match(records, /userRole === 'HR Manager' \|\| userRole === 'HR Staff'/)
  assert.match(records, /<DeploymentRecordsFilterModal/)
  assert.match(records, /<DeploymentRecordActionsMenu/)
  assert.match(records, /Open a worker record to view its authoritative audit history\./)
  assert.doesNotMatch(records, /ComplianceProgress|accessed worker record for/)
  assert.match(filters, />Filter Records</)
  assert.match(filters, />Apply Filters</)
  assert.match(actions, /Edit Record/)
  assert.match(actions, /Extend Contract/)
  assert.match(actions, /Archive Record/)
  assert.match(archive, />Archive this record\?</)
  assert.match(archive, /documents, compliance history, and past contracts will be kept/i)
  assert.match(extension, /The new end date must be after the current end date/)
  assert.match(extension, /A reason is required to extend a contract/)
  assert.doesNotMatch(sources, /figma\.com\/api\/mcp\/asset/)
})

test('a worker whose latest deployment ended shows Ended, not their employment class', () => {
  const source = read('./DeploymentRecords.tsx')
  assert.match(source, /Ended: \[pendingIcon, 'text-\[#6b6b70\]'\]/)
  const pills = source.match(/<StatusPill type="deployment" value=\{record\.status === 'Ended' \? 'Ended' : record\.employment_status\} \/>/g) ?? []
  assert.equal(pills.length, 2)
})

test('HR Staff reach Master Lists (client factories, positions) from Records', () => {
  const source = read('./DeploymentRecords.tsx')
  assert.match(source, /portalRole === 'HR Staff' && \(\s*<button\s+type="button"\s+onClick=\{\(\) => onNavigate\('Master Lists'\)\}/)
})

test('select Escape closes only the open list, not the surrounding dialog', () => {
  const select = read('./DeploymentRecordSelect.tsx')
  assert.match(select, /event\.key !== 'Escape' \|\| !open/)
  assert.match(select, /event\.stopPropagation\(\)/)
})

test('row menu actions park focus on the row Actions button before a dialog opens', () => {
  const records = read('./DeploymentRecords.tsx')
  assert.match(records, /data-record-id=\{record\.employee_id\}/)
  assert.match(records, /closeMenuKeepingFocus\(record\.employee_id\); handleEdit/)
  assert.match(records, /closeMenuKeepingFocus\(record\.employee_id\); handleExtend/)
  assert.match(records, /closeMenuKeepingFocus\(record\.employee_id\); handleArchive/)
})

test('row trigger lookup escapes the id and a confirmed archive moves focus to the page heading', () => {
  const records = read('./DeploymentRecords.tsx')
  assert.match(records, /data-record-id="\$\{CSS\.escape\(employeeId\)\}"/)
  assert.match(records, /id="tmj-dr-page-title" tabIndex=\{-1\}/)
  assert.match(records, /getElementById\('tmj-dr-page-title'\)\?\.focus\(\)/)
})

test('row action menu is a keyboard menu button that the table cannot clip', () => {
  const records = read('./DeploymentRecords.tsx')
  const actions = read('./DeploymentRecordActionsMenu.tsx')
  assert.match(records, /aria-haspopup="menu"/)
  assert.match(records, /aria-expanded=\{openMenuId === record\.employee_id\}/)
  assert.match(records, /position: 'fixed'/)
  assert.match(actions, /ArrowDown: index \+ 1, ArrowUp: index - 1, Home: 0, End: list\.length - 1/)
  assert.match(actions, /event\.key === 'Tab'/)
  assert.doesNotMatch(records, /openUp/)
})

test('select lists support arrow-key, Home/End and Tab handling', () => {
  const select = read('./DeploymentRecordSelect.tsx')
  assert.match(select, /onKeyDown=\{handleListKeyDown\}/)
  assert.match(select, /ArrowDown: index \+ 1, ArrowUp: index - 1, Home: 0, End: list\.length - 1/)
  assert.match(select, /\[role="option"\]\[aria-selected="true"\]/)
})

test('Extend Contract is a real form so Enter submits through its own validation', () => {
  const extension = read('./ExtendContractModal.tsx')
  assert.match(extension, /<form noValidate onSubmit=\{\(event\) => \{ event\.preventDefault\(\); submit\(\) \}\}/)
  assert.match(extension, /type="submit"/)
})
