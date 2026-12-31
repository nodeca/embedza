'use strict'

const { after, before, describe, it } = require('node:test')
const assert = require('node:assert/strict')
const { once } = require('node:events')
const http = require('node:http')
const { text } = require('node:stream/consumers')
const server = http.createServer(require('../support/demo/server'))

async function get (path) {
  const req = http.get({ host: '127.0.0.1', port: server.address().port, path, agent: false })
  const [res] = await once(req, 'response')
  assert.equal(res.statusCode, 200)
  assert.match(res.headers['content-type'], /^application\/json/)
  return JSON.parse(await text(res))
}

describe('Embedza demo middleware', function () {
  before(async function () {
    server.listen(0, '127.0.0.1')
    await once(server, 'listening')
  })

  after(async function () {
    server.close()
    await once(server, 'close')
  })

  it('resolve url', { timeout: 60000 }, async function () {
    const res = await get('/?url=https://www.youtube.com/watch?v=AqHZJe6306k')
    assert.equal(res.info.meta.title, 'Turn Your Phone 90 Degrees')
    assert.match(res.block, /ez-player-placeholder/)
    assert.match(res.inline, /Turn Your Phone 90 Degrees/)
  })

  it('returns the provider list even for an unsupported URL', async function () {
    const res = await get('/?url=https://example.org/')
    assert.match(res.error, /Can not recognize url/)
    assert.ok(res.providers.includes('youtube.com'))
  })
})
