import assert from 'node:assert/strict'
import test from 'node:test'
import { buildThermalSlipHtml } from './thermal-print.ts'

test('slip is sized for 58mm paper and escapes worker-supplied text', () => {
  const html = buildThermalSlipHtml({
    header: ['T.M.J. MANPOWER SERVICES'],
    title: 'DISPATCH SLIP',
    rows: [['Employee Name', '<img src=x onerror=alert(1)>'], ['Manager', '']],
    signature: { name: 'Staff', label: "Dispatcher's Signature" },
  })
  assert.match(html, /@page \{ size: 58mm auto; margin: 0 \}/)
  assert.match(html, /width: 48mm/)
  assert.doesNotMatch(html, /<img/)
  assert.match(html, /&lt;img src=x onerror=alert\(1\)&gt;/)
  // Missing values print a blank underline to fill in by hand.
  assert.match(html, /<p class="l">Manager:<\/p><p class="v"><\/p>/)
  assert.match(html, /Dispatcher&#39;s Signature/)
})
