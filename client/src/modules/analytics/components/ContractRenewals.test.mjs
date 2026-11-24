import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const source = readFileSync(new URL('./ContractRenewals.tsx', import.meta.url), 'utf8')

test('contract renewals uses the owner-only read endpoint', () => {
  assert.match(source, /fetchOwnerContractRenewals/)
  assert.match(source, /owner-contract-renewals/)
  assert.doesNotMatch(source, /useMutation|method:\s*['"](?:POST|PUT|PATCH|DELETE)/)
})

test('contract renewals preserves semantic table and live states', () => {
  assert.match(source, /<table/)
  assert.match(source, /<th scope="col"/)
  assert.match(source, /<th scope="row"/)
  assert.match(source, /Loading contract renewals/)
  assert.match(source, /No contracts are expiring in the next 30–60 days/)
  assert.match(source, /role="alert"/)
})

test('contract renewals matches the owner navigation and local asset boundary', () => {
  for (const label of ['Dashboard', 'Deployment Records', 'User Accounts', 'Reports']) {
    assert.match(source, new RegExp(`['"]${label}['"]`))
  }
  assert.match(source, /Agency Owner/)
  assert.match(source, /aria-label="Back to dashboard"/)
  assert.match(source, /\/images\/archived-workers-4041/)
  assert.doesNotMatch(source, /figma\.com\/api\/mcp\/asset/)
})
