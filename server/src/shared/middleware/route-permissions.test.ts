import assert from 'node:assert/strict'
import { test } from 'node:test'

// TMJ-021..025: every applicant and worker route must name a permission from the
// matrix (requirePermission also blocks inactive profiles). requireRole is gone.
const { readFileSync } = require('node:fs') as typeof import('node:fs')
const { join } = require('node:path') as typeof import('node:path')
const read = (rel: string) => readFileSync(join(__dirname, '../../modules', rel), 'utf8')

const files: Array<[string, string]> = [
  ['applicants/routes/applicant.routes.ts', 'applicantRouter'],
  ['employees/routes/worker.routes.ts', 'workerRouter'],
]

for (const [file, router] of files) {
  test(`${file}: no requireRole and every route requires a permission`, () => {
    const source = read(file)
    assert.doesNotMatch(source, /requireRole\(/)
    const verbs = ['get', 'post', 'put', 'patch', 'delete']
    const routes = source.split(/\r?\n/).filter((l) => verbs.some((v) => l.startsWith(`${router}.${v}(`)))
    assert.ok(routes.length > 5)
    const open = routes.filter((l) => !l.includes('requirePermission('))
    assert.deepEqual(open, [])
  })
}
