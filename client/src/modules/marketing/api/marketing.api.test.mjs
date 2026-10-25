import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fetchFaqAnswers } from './marketing.api.ts'

test('FAQ client validates responses, reports failures, and forwards cancellation', async (t) => {
  const signal = new AbortController().signal
  const answers = { requirements: 'Bring ID', age: 'Ask the team', location: 'Bulacan', walkIn: 'Call ahead' }
  const mock = t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url, '/api/public/faqs')
    assert.equal(options.signal, signal)
    return Response.json(answers)
  })
  assert.deepEqual(await fetchFaqAnswers({ signal }), answers)
  mock.mock.mockImplementation(async () => Response.json({ requirements: '' }))
  await assert.rejects(fetchFaqAnswers({ signal }))
  mock.mock.mockImplementation(async () => new Response(null, { status: 503 }))
  await assert.rejects(fetchFaqAnswers({ signal }), /Unable to load answers/)
  mock.mock.mockImplementation(async () => { throw new TypeError('Network unavailable') })
  await assert.rejects(fetchFaqAnswers({ signal }), /Network unavailable/)
})
