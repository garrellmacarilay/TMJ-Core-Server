import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const routes = readFileSync(new URL('../src/modules/employees/routes/worker.routes.ts', import.meta.url), 'utf8')
const controller = readFileSync(new URL('../src/modules/employees/controllers/worker.controller.ts', import.meta.url), 'utf8')
const roleMiddleware = readFileSync(new URL('../src/shared/middleware/role.middleware.ts', import.meta.url), 'utf8')

assert.match(routes, /get\('\/dashboard', requireRole\('Employee'\), controller\.getDashboard\)/)
assert.match(routes, /patch\('\/notifications\/:id\/read', requireRole\('Employee'\), controller\.markNotificationRead\)/)
assert.match(roleMiddleware, /Authorization:\s*`Bearer \$\{accessToken\}`/)
assert.doesNotMatch(controller, /from\('profiles'\)/)
assert.match(controller, /getWorkerDashboard\(userId, accessToken\)/)
assert.match(controller, /markNotificationRead\(userId, notificationId, accessToken\)/)

console.log('Worker portal routes enforce Employee access under the caller token.')
