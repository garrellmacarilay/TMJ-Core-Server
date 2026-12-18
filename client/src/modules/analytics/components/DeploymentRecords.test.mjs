import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const read = (file) => readFileSync(new URL(file, import.meta.url), 'utf8')

test('Staff Edit Record uses the Dispatch Form source in a page and preserves the manager modal', () => {
  const records = read('./DeploymentRecords.tsx')
  const editor = read('./StaffEditRecord.tsx')
  assert.match(records, /if \(isStaff && editingRecord\)[\s\S]*?<StaffEditRecord/)
  assert.match(records, /<RecordFormModal/)
  assert.match(editor, /fetchDispatchForm\(employeeId, true\)/)
  assert.match(editor, /gcTime: 0/)
  assert.match(editor, /await saveStaffRecord\(employeeId, changes\)/)
  assert.doesNotMatch(editor, /<Modal|recordDispatchFormIssued|printDispatchForm/)
  for (const heading of ['Personal Information', 'Family Background', 'Government Identifiers', 'Emergency Contact', 'Educational Background', 'Employment History', 'Deployment Details']) {
    assert.ok(editor.includes('<h2>' + heading + '</h2>'))
  }
})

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
  assert.match(read('../../employees/components/RecordStatusPill.tsx'), /Ended: \[pendingIcon, 'text-\[#6b6b70\]'\]/)
  const pills = source.match(/<StatusPill type="deployment" value=\{record\.status === 'Ended' \? 'Ended' : record\.employment_status\} \/>/g) ?? []
  assert.equal(pills.length, 2)
})

test('HR Staff reach Master Lists (client factories, positions) from Records', () => {
  const source = read('./DeploymentRecords.tsx')
  assert.match(source, /portalRole === 'HR Staff' && \(\s*<button\s+type="button"\s+onClick=\{\(\) => onNavigate\('Master Lists'\)\}/)
})
