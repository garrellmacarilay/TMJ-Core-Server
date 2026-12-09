import assert from 'node:assert/strict'
import test from 'node:test'
import { buildThermalSlipHtml } from './thermal-print.ts'

test('slip is sized for 58mm paper and escapes worker-supplied text', () => {
  const html = buildThermalSlipHtml({
    title: 'Dispatch Slip',
    rows: [['Name', '<img src=x onerror=alert(1)>']],
    footer: ['TMJ Manpower Services'],
  })
  assert.match(html, /@page \{ size: 58mm auto; margin: 0 \}/)
  assert.match(html, /width: 48mm/)
  assert.doesNotMatch(html, /<img/)
  assert.match(html, /&lt;img src=x onerror=alert\(1\)&gt;/)
})
