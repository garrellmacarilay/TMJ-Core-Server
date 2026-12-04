import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import { build } from 'esbuild'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

const root = (path) => new URL(`../../../${path}`, import.meta.url)
const read = (path) => readFileSync(root(path), 'utf8')
const manifest = JSON.parse(read('public/manifest.webmanifest'))

/** Width and height from a PNG's IHDR chunk. */
function pngSize(path) {
  const bytes = readFileSync(root(path))
  assert.equal(bytes.subarray(1, 4).toString('ascii'), 'PNG', `${path} is not a PNG`)
  return `${bytes.readUInt32BE(16)}x${bytes.readUInt32BE(20)}`
}

test('the manifest makes the app installable as a standalone app', () => {
  assert.equal(manifest.display, 'standalone')
  assert.equal(manifest.start_url, '/')
  assert.equal(manifest.scope, '/')
  assert.equal(manifest.id, '/')
  assert.ok(manifest.name && manifest.short_name && manifest.short_name.length <= 12)
  assert.match(manifest.theme_color, /^#[0-9a-f]{6}$/i)
  assert.match(manifest.background_color, /^#[0-9a-f]{6}$/i)
  assert.equal(manifest.theme_color.toLowerCase(), '#f54a00', 'the brand orange')
})

test('every manifest icon exists at its declared size, with a standard and a maskable 512 icon', () => {
  for (const icon of manifest.icons) {
    assert.equal(icon.type, 'image/png')
    assert.equal(pngSize(`public${icon.src}`), icon.sizes, icon.src)
  }
  const has = (size, purpose) => manifest.icons.some((i) => i.sizes === size && i.purpose === purpose)
  assert.ok(has('192x192', 'any'))
  assert.ok(has('512x512', 'any'))
  assert.ok(has('512x512', 'maskable'))
  assert.equal(pngSize('public/icons/apple-touch-icon.png'), '180x180')
  assert.equal(pngSize('public/icons/favicon.png'), '64x64')
})

test('the HTML head links the manifest, theme colour, icons and a mobile viewport', () => {
  const html = read('index.html')
  assert.match(html, /<link rel="manifest" href="\/manifest\.webmanifest"/)
  assert.match(html, /<meta name="theme-color" content="#f54a00"/)
  assert.match(html, /<link rel="apple-touch-icon" href="\/icons\/apple-touch-icon\.png"/)
  assert.match(html, /<link rel="icon" type="image\/png" href="\/icons\/favicon\.png"/)
  assert.match(html, /name="viewport" content="width=device-width, initial-scale=1\.0"/)
  assert.match(html, /apple-mobile-web-app-capable/)
  assert.doesNotMatch(html, /vite\.svg/)
})

test('the offline page is self-contained, explains itself and can retry', () => {
  const html = read('public/offline.html')
  assert.match(html, /<html lang="en">/)
  assert.match(html, /<title>[^<]*offline/i)
  assert.match(html, /You're offline/)
  assert.match(html, /onclick="location\.reload\(\)"/)
  assert.match(html, /never stored for offline use/)
  // No external requests: it must render with no network at all.
  assert.doesNotMatch(html, /https?:\/\//)
  assert.doesNotMatch(html, /<script/i)
  assert.match(html, /src="\/icons\/icon-192\.png"/)
})

test('the service worker is registered only in production builds, after load, for the whole site', () => {
  const src = read('src/shared/pwa/registerServiceWorker.ts')
  assert.match(src, /!import\.meta\.env\.PROD/)
  assert.match(src, /'serviceWorker' in navigator/)
  assert.match(src, /addEventListener\('load'/)
  assert.match(src, /register\('\/sw\.js', \{ scope: '\/' \}\)/)
  assert.match(src, /\.catch\(/)
  const main = read('src/main.tsx')
  assert.match(main, /registerServiceWorker\(\)/)
  assert.match(main, /<RouterProvider router=\{router\} \/>\s*<OfflineBanner \/>/)
})

const result = await build({
  entryPoints: [fileURLToPath(root('src/shared/pwa/OfflineBanner.tsx'))],
  bundle: true, write: false, platform: 'node', format: 'cjs', packages: 'external',
})
const mod = { exports: {} }
new Function('require', 'module', 'exports', result.outputFiles[0].text)(createRequire(import.meta.url), mod, mod.exports)
const OfflineBanner = mod.exports.default

test('the offline indicator appears only when offline, announces itself, and never blocks the page', () => {
  assert.equal(renderToStaticMarkup(React.createElement(OfflineBanner, { online: true })), '')
  const html = renderToStaticMarkup(React.createElement(OfflineBanner, { online: false }))
  assert.match(html, /role="status"/)
  assert.match(html, /aria-live="polite"/)
  assert.match(html, /You(&#x27;|')re offline/)
  assert.match(html, /pointer-events-none fixed/)
  // With no override it follows the browser, which server-renders as online.
  assert.equal(renderToStaticMarkup(React.createElement(OfflineBanner)), '')
  const hook = read('src/shared/pwa/useOnlineStatus.ts')
  assert.match(hook, /addEventListener\('offline'/)
  assert.match(hook, /navigator\.onLine/)
})
