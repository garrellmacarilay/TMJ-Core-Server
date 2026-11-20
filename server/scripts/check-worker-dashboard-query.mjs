import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const workerService = readFileSync(new URL('../src/modules/employees/services/worker.service.ts', import.meta.url), 'utf8')

const dashboardProfileQuery = workerService.split(".from('profiles')")[1]?.split('.eq')[0] ?? ''
assert.match(dashboardProfileQuery, /first_name, middle_name, last_name, role_id/)
assert.doesNotMatch(dashboardProfileQuery, /\bemail\b/)
assert.match(workerService, /email: null/)

console.log('worker dashboard profile query excludes the unavailable profiles.email column')
