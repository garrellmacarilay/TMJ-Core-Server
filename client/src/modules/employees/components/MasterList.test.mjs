import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const source = readFileSync(new URL('./MasterList.tsx', import.meta.url), 'utf8')

test('a worker whose current deployment ended shows Ended in the employee master list', () => {
  assert.match(source, /<StatusPill value=\{row\.deployment_status === 'Ended' \? 'Ended' : row\.employment_status\} \/>/)
})

test('View Client Factory opens on the factories, and each row keeps its Edit and Delete buttons in view', () => {
  assert.match(source, /useState<MasterTab>\('companies'\)/)
  const actions = source.split('{/* The table is wider')[1]?.split('</div>')[0] ?? ''
  assert.match(actions, /sm:sticky sm:right-0/)
  assert.match(actions, /Edit/)
  assert.match(actions, /<FactoryDeletionButton factory=\{row\} action="request" onSelect=\{setDeletion\}/)
  assert.match(actions, /<FactoryDeletionButton factory=\{row\} action="cancel" onSelect=\{setDeletion\}/)
})
