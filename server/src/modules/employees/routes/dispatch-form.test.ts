import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'

const routes = readFileSync(join(__dirname, 'worker.routes.ts'), 'utf8')
const controller = readFileSync(join(__dirname, '../controllers/dispatch-slip.controller.ts'), 'utf8')

test('Dispatch Form routes need documents:generate', () => {
  assert.match(routes, /get\('\/employees\/:id\/dispatch-form', requirePermission\('documents:generate'\), dispatchSlipController\.previewForm\)/)
  assert.match(routes, /post\('\/employees\/:id\/dispatch-form', requirePermission\('documents:generate'\), dispatchSlipController\.issueForm\)/)
})

test('the form is logged before its fields are returned, and the log fails the request', () => {
  const issue = controller.slice(controller.indexOf('issueForm ='))
  const logged = issue.indexOf('await writeAuditLog(')
  assert.ok(logged > 0 && logged < issue.indexOf('res.status(200)'))
  assert.match(issue, /document_type: 'Dispatch Form'/)
  assert.match(issue, /accessToken: req\.accessToken/)
})
