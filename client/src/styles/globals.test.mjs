import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const css = readFileSync(new URL('./globals.css', import.meta.url), 'utf8')
const pkg = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8'))

test('globals.css uses the Tailwind v4 entry so utility classes are generated', () => {
  assert.match(pkg.dependencies.tailwindcss, /^\^?4\./)
  assert.match(css, /@import "tailwindcss";/)
  // v3 directives are ignored by v4 and silently produce no utilities.
  assert.doesNotMatch(css, /^@tailwind (?:base|components|utilities);/m)
})

test('the dark: variant follows the app .dark class, not the operating system setting', () => {
  // Without this, an OS in dark mode turns every `dark:` utility on (dark modals under a light app theme).
  assert.match(css, /@custom-variant dark \(&:where\(\.dark, \.dark \*\)\);/)
})
