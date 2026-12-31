import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const source = readFileSync(new URL('./SignupForm.tsx', import.meta.url), 'utf8')

test('signup refuses the names the server refuses (SCRUM-28)', () => {
  const literal = source.match(/NAME_PATTERN = ("[^\n]*")/)[1]
  // Browsers compile the pattern attribute like this, with the v flag.
  const name = new RegExp(`^(?:${JSON.parse(literal)})$`, 'v')
  for (const good of ['Ana', 'Ma. Ñiño', "O'Neil-Dela Cruz", 'Santos Jr.', ' Ana ']) assert.ok(name.test(good), good)
  for (const bad of ['Ju4n!', '123', '<b>Cruz</b>', '-', '']) assert.ok(!name.test(bad), bad)
  assert.equal(source.match(/pattern=\{NAME_PATTERN\}/g).length, 2)
})
