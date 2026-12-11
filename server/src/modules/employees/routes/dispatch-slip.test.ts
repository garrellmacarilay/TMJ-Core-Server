import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'

const routes = readFileSync(join(__dirname, 'worker.routes.ts'), 'utf8')
const controller = readFileSync(join(__dirname, '../controllers/dispatch-slip.controller.ts'), 'utf8')

test('Dispatch Slip route needs documents:generate', () => {
  assert.match(routes, /post\('\/employees\/:id\/dispatch-slip', requirePermission\('documents:generate'\), dispatchSlipController\.issue\)/)
})

test('the slip is logged before its fields are returned, and the log fails the request', () => {
  const issue = controller.slice(controller.indexOf('issue ='), controller.indexOf('previewForm ='))
  const logged = issue.indexOf('await writeAuditLog(')
  assert.ok(logged > 0 && logged < issue.indexOf('res.status(200)'))
  assert.match(issue, /document_type: 'Dispatch Slip'/)
  assert.match(issue, /accessToken: req\.accessToken/)
  // The printed slip's company fields come back only after the log lands.
  assert.ok(issue.indexOf('company_address') > issue.indexOf('res.status(200)'))
})
