import assert from 'node:assert/strict'
import { test } from 'node:test'
import express from 'express'
import { marketingRouter } from './marketing.routes'

test('public FAQ answers are available without an authenticated session', async () => {
  const app = express()
  app.use('/api/public', marketingRouter)
  app.use((_req, res) => { res.sendStatus(401) })
  const server = app.listen(0)
  try {
    const address = server.address()
    assert.ok(address && typeof address !== 'string')
    const response = await fetch(`http://127.0.0.1:${address.port}/api/public/faqs`)
    assert.equal(response.status, 200)
    const answers = await response.json()
    assert.ok(answers && typeof answers === 'object')
    assert.deepEqual(Object.keys(answers), ['requirements', 'age', 'location', 'walkIn'])
    assert.ok(Object.values(answers).every(answer => typeof answer === 'string' && answer.length > 0))
    assert.equal((await fetch(`http://127.0.0.1:${address.port}/api/private`)).status, 401)
  } finally {
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()))
  }
})
