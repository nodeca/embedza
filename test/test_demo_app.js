'use strict'

const { after, before, describe, it } = require('node:test')
const { once } = require('node:events')
const { spawn } = require('child_process')

describe('Embedza demo', function () {
  let app

  const PORT = 5002
  const request = require('supertest')('http://127.0.0.1:' + PORT)

  before(async function () {
    app = spawn(
      process.execPath,
      ['../support/server.js'],
      {
        cwd: __dirname,
        env: Object.assign({}, process.env, { PORT })
      }
    )

    // The server logs its address once it starts listening.
    await once(app.stdout, 'data')
  }, { timeout: 60000 })

  it('ping root', { timeout: 60000 }, function () {
    return request
      .get('/')
      .expect(200)
      .expect(/<!DOCTYPE html>/)
  })

  it('resolve url', { timeout: 60000 }, function () {
    return request
      .get('/?url=https://www.youtube.com/watch?v=AqHZJe6306k')
      .expect(200)
      .expect(/Turn Your Phone 90 Degrees/)
  })

  after(function () {
    if (app) app.kill()
  })
})
