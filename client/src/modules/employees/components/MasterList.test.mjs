import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const source = readFileSync(new URL('./MasterList.tsx', import.meta.url), 'utf8')

test('a worker whose current deployment ended shows Ended in the employee master list', () => {
  assert.match(source, /<StatusPill value=\{row\.deployment_status === 'Ended' \? 'Ended' : row\.employment_status\} \/>/)
})
