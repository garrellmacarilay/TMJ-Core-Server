import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const source = readFileSync(new URL('./OwnerReports.tsx', import.meta.url), 'utf8')
const styles = readFileSync(new URL('./OwnerPortal.css', import.meta.url), 'utf8')
const sidebar = readFileSync(new URL('../../../shared/components/AppSidebar.tsx', import.meta.url), 'utf8')

test('reports filter by client and include the 30-60 day renewals table', () => {
  assert.match(source, /const clients = clientFilter \? allClients\.filter\(\(client\) => client\.name === clientFilter\) : allClients/)
  assert.match(source, /\.filter\(\(renewal\) => !clientFilter \|\| renewal\.company_name === clientFilter\)/)
  assert.match(source, /Contracts Ending in 30–60 Days/)
  assert.doesNotMatch(source, /clients\.slice\(0, 8\)/)
})

test('reports keep PDF printing without CSV export controls or downloads', () => {
  assert.doesNotMatch(source, /export\s*csv|downloadCsv|text\/csv/i)
  assert.match(source, /Generate PDF/)
  assert.match(source, /onClick=\{\(\) => window\.print\(\)\}/)
  // The shared sidebar hides itself when printing; the report's own chrome is hidden in the print CSS.
  assert.match(sidebar, /print:hidden/)
  assert.match(styles, /@media print \{[\s\S]*?\.owner-reports \.owner-report-filters[\s\S]*?display: none !important/)
  // The feed has no date range; the period control must stay honest.
  assert.match(source, /id="owner-report-period" disabled/)
  assert.doesNotMatch(source, /not available in this read-only report view/)
})

test('reports keep each role on its own navigation', () => {
  assert.match(source, /<AppSidebar role=\{role\} activePage="Reports"/)
})

test('summary tiles follow the client filter or say they are agency-wide', () => {
  const src = readFileSync(new URL('./OwnerReports.tsx', import.meta.url), 'utf8')
  assert.match(src, /clientFilter \? clients\.reduce\(\(sum, client\) => sum \+ client\.worker_count, 0\) : analytics\.active_workers/)
  assert.match(src, /clientFilter \? clients\.length : analytics\.total_active_factories/)
  assert.match(src, /\['Contracts in 30–60 days', analytics \? String\(renewals\.length\)/)
  assert.match(src, /'Urgent Alerts \(all clients\)'/)
  assert.match(src, /'Recent history entries \(all clients\)'/)
})

test('deployment summary follows the Figma table with a deployed-worker total', () => {
  assert.match(source, /Deployment Summary/)
  assert.match(source, />Client Company</)
  assert.match(source, />Workers</)
  // The agency-wide total is shown only when no client filter is applied.
  assert.match(source, /analytics && !clientFilter && clients\.length > 0/)
  assert.match(source, /<tfoot[\s\S]*?\{analytics\.active_workers\}/)
  assert.doesNotMatch(source, /owner-client-summary/)
})
