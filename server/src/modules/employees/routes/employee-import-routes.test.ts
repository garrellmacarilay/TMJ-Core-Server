import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'

const read = (...parts: string[]) => readFileSync(join(__dirname, '..', ...parts), 'utf8')
const routes = read('routes', 'worker.routes.ts')
const importRoutes = routes.split(/\r?\n/).filter((l) => l.includes('/employees/import/'))

test('the three import routes need workers:import, precede /employees/:id, and parse the upload after the permission check', () => {
  assert.equal(importRoutes.length, 3)
  for (const line of importRoutes) assert.ok(line.includes("requirePermission('workers:import')"), line)
  for (const line of importRoutes.filter((l) => l.includes('.post('))) {
    assert.ok(line.indexOf("requirePermission('workers:import')") < line.indexOf('employeeImportUpload'), line)
  }
  assert.ok(routes.indexOf('/employees/import/template') < routes.indexOf("get('/employees/:id'"))
  assert.ok(routes.indexOf('workerRouter.use(authenticate)') < routes.indexOf('/employees/import/'))
})

test('the acting profile and the file come from the session and the upload, never the request body', () => {
  const controller = read('controllers', 'employee-import.controller.ts')
  assert.match(controller, /actorId: req\.hrProfileId!/)
  assert.doesNotMatch(controller, /req\.body\??\.(actor|profile|user)/)
  assert.match(controller, /Preview the file before importing it/)
  const upload = read('middleware', 'employee-import-upload.ts')
  assert.match(upload, /limits: \{ fileSize: IMPORT_MAX_BYTES, files: 1, fields: 1 \}/)
  assert.match(upload, /\.single\('file'\)/)
  assert.match(upload, /multer\.memoryStorage\(\)/)
  assert.match(upload, /\\\.xlsx\$/)
})

test('the uploaded file is never written to storage and row data is never logged', () => {
  const service = read('services', 'employee-import.ts')
  assert.doesNotMatch(service, /uploadPrivateFile|writeFile|createWriteStream|console\./)
})
