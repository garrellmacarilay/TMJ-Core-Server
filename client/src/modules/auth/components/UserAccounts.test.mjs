import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const read = (file) => readFileSync(new URL(file, import.meta.url), 'utf8')
const source = read('./UserAccounts.tsx')

test('the accounts table has no fixed minimum width or sideways scroller, so it always fits the page', () => {
  assert.doesNotMatch(source, /min-w-\[9\d\d px\]|min-w-\[960px\]/)
  assert.doesNotMatch(source, /overflow-x-auto/)
  // Every column is flexible (minmax(0, …)) or a small fixed size; nothing wider than a row can force a scroll.
  assert.match(source, /sm:grid-cols-\[minmax\(0,1fr\)_112px_92px_140px\]/)
  assert.match(source, /xl:grid-cols-\[minmax\(0,1\.1fr\)_minmax\(0,1\.4fr\)_112px_92px_104px_204px\]/)
})

test('the heading rows use the same column definitions as the account rows', () => {
  const mid = /grid-cols-\[minmax\(0,1fr\)_112px_92px_140px\]/g
  const wide = /grid-cols-\[minmax\(0,1\.1fr\)_minmax\(0,1\.4fr\)_112px_92px_104px_204px\]/g
  assert.equal((source.match(mid) ?? []).length, 2, 'COLUMNS_MID plus the mid heading row')
  assert.equal((source.match(wide) ?? []).length, 2, 'COLUMNS_WIDE plus the wide heading row')
  assert.match(source, /\['User', 'Role', 'Status', 'Actions'\]/)
  assert.match(source, /\['Name', 'Email', 'Role', 'Status', 'Created', 'Actions'\]/)
})

test('every item stays visible at every width: a card per account on phones, a User column in the middle, six columns when wide', () => {
  assert.match(source, /hidden h-\[45px\][^"]*sm:grid xl:hidden/)
  assert.match(source, /hidden h-\[45px\][^"]*xl:grid/)
  assert.match(source, /flex min-w-0 flex-col xl:contents/)
  assert.match(source, /<span className="xl:hidden">Created <\/span>/)
  assert.match(source, /flex flex-wrap items-center gap-1 xl:order-6/, 'three 44px buttons fit the 140px column')
  assert.match(source, /actionButton = 'inline-flex size-11 /)
  for (const action of ['Edit', 'Deactivate', 'Reactivate', 'Delete']) {
    const icon = action === 'Reactivate' ? 'activate' : action.toLowerCase()
    assert.ok(source.includes('aria-label={`' + action + ' ${fullName(u) || u.email}'))
    assert.equal(source.split(`src="/images/user-accounts/${icon}.svg" alt=""`).length - 1, 1)
    assert.match(read(`../../../../public/images/user-accounts/${icon}.svg`), /<svg [^>]*width="18" height="18"/)
  }
})

test('the filter bar grows when it wraps instead of spilling over the table', () => {
  assert.match(source, /mt-4 flex min-h-12 flex-wrap/)
  assert.doesNotMatch(source, /mt-4 flex h-12 flex-wrap/)
  assert.match(source, /w-full[^"]*sm:w-\[280px\]/)
})

test('the page uses the shared navigation for HR Manager like every other manager page', () => {
  assert.match(source, /<AppSidebar role="HR Manager" activePage="User Accounts"/)
  assert.doesNotMatch(source, /<aside/)
})
