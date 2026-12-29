import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const source = readFileSync(new URL('./Modal.tsx', import.meta.url), 'utf8')

test('Modal exposes dialog semantics and manages keyboard focus', () => {
  assert.match(source, /role="dialog"/)
  assert.match(source, /aria-modal="true"/)
  assert.match(source, /style=\{\{ inset: 0 \}\}/)
  assert.match(source, /aria-labelledby=\{title \? titleId/)
  assert.match(source, /event\.key === 'Escape'/)
  assert.match(source, /event\.key !== 'Tab'/)
  assert.match(source, /previousFocusRef\.current\?\.focus\(\)/)
})

test('Modal focus effect does not re-run when onClose changes (SCRUM-30)', () => {
  assert.match(source, /onCloseRef\.current = onClose/)
  assert.match(source, /\}, \[open, mounted\]\)/)
  assert.doesNotMatch(source, /\[open, onClose, mounted\]/)
})
