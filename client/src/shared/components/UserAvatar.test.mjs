import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import { build } from 'esbuild'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

const result = await build({
  entryPoints: [fileURLToPath(new URL('./UserAvatar.tsx', import.meta.url))],
  bundle: true, write: false, platform: 'node', format: 'cjs', packages: 'external',
})
const mod = { exports: {} }
new Function('require', 'module', 'exports', result.outputFiles[0].text)(createRequire(import.meta.url), mod, mod.exports)
const UserAvatar = mod.exports.default
const source = readFileSync(new URL('./UserAvatar.tsx', import.meta.url), 'utf8')
const render = (props) => renderToStaticMarkup(React.createElement(UserAvatar, { fallback: '/images/default.png', size: 40, ...props }))

test('with no photo the default avatar is shown', () => {
  assert.match(render({ src: null }), /<img src="\/images\/default\.png" alt="" width="40" height="40"/)
  assert.match(render({ src: undefined }), /src="\/images\/default\.png"/)
  assert.match(render({ src: '' }), /src="\/images\/default\.png"/)
})

test('with a photo that photo is shown', () => {
  assert.match(render({ src: 'https://signed.example/p.png?sig=1' }), /src="https:\/\/signed\.example\/p\.png\?sig=1"/)
})

test('a photo that fails to load (an expired signed link) falls back to the default instead of a broken image', () => {
  assert.match(source, /onError=\{\(\) => \{ if \(src\) setFailed\(src\) \}\}/)
  assert.match(source, /const shown = src && src !== failed \? src : fallback/)
})
