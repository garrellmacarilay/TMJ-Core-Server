// Static RBAC and wiring validation for TMJ-119 Agency Owner Contract Renewals.
// Run: node scripts/check-owner-contract-renewals.mjs (from server/)

import assert from 'node:assert'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const root = process.cwd()
const controller = readFileSync(join(root, 'src/modules/employees/controllers/hr.controller.ts'), 'utf8')
const routes = readFileSync(join(root, 'src/modules/employees/routes/worker.routes.ts'), 'utf8')

const routeLines = routes.split('\n')
const renewalRouteIndex = routeLines.findIndex((line) => line.includes("workerRouter.get('/employees/contract-renewals'"))
const detailRouteIndex = routeLines.findIndex((line) => line.includes("workerRouter.get('/employees/:id'"))

assert.ok(renewalRouteIndex !== -1, 'owner contract-renewals route is not registered')
assert.ok(detailRouteIndex !== -1 && renewalRouteIndex < detailRouteIndex, 'contract-renewals route must precede /employees/:id')
// TMJ-121 decision: Owner, HR Manager and HR Staff may view renewals, via contracts:view in the permission matrix.
assert.ok(
  routeLines[renewalRouteIndex].includes("requirePermission('contracts:view')"),
  'contract-renewals route must require the contracts:view permission directly'
)

const handler = controller.split('contractRenewals =')[1]?.split('/**')[0] ?? ''
assert.ok(handler.includes('getAnalyticsDashboard(req.accessToken!)'), 'contract-renewals handler must reuse the approved analytics calculation')
assert.ok(handler.includes('dashboard.upcoming_renewals'), 'contract-renewals handler must return only upcoming renewals')
assert.ok(!handler.includes('writeAuditLog'), 'read-only contract-renewals handler must not create audit mutations')

const sharedAnalyticsRoute = routeLines.find((line) => line.includes("workerRouter.get('/employees/analytics'")) ?? ''
assert.ok(sharedAnalyticsRoute.includes("requirePermission('analytics:view')"), 'shared HR analytics access changed unexpectedly')

console.log('check-owner-contract-renewals: RBAC and read-only projection checks passed')
