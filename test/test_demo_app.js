'use strict'

const { after, before, describe, it } = require('node:test')
const assert = require('node:assert/strict')
const { once } = require('node:events')
const http = require('node:http')
const { text } = require('node:stream/consumers')
const server = require('../support/server')

async function get (path) {
  const req = http.get({ host: '127.0.0.1', port: server.address().port, path, agent: false })
  const [res] = await once(req, 'response')
  return { status: res.statusCode, type: res.headers['content-type'], body: await text(res) }
}

describe('Embedza demo', function () {
  before(async function () {
    server.listen(0, '127.0.0.1')
    await once(server, 'listening')
  })

  after(async function () {
    server.close()
    await once(server, 'close')
  })

  it('ping root', { timeout: 60000 }, async function () {
    const res = await get('/')
    assert.equal(res.status, 200)
    assert.match(res.body, /<!DOCTYPE html>/)
  })

  it('resolve url', { timeout: 60000 }, async function () {
    const res = await get('/?url=https://www.youtube.com/watch?v=AqHZJe6306k')
    assert.equal(res.status, 200)
    assert.match(res.body, /Turn Your Phone 90 Degrees/)
  })

  it('serves only the demo assets', async function () {
    const css = await get('/index.css')
    const js = await get('/player.js')
    assert.equal(css.status, 200)
    assert.match(css.type, /^text\/css/)
    assert.equal(js.status, 200)
    assert.match(js.type, /^application\/javascript/)
    assert.equal((await get('/README.md')).status, 404)
  })
})
