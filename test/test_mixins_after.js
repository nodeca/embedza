'use strict'

const { describe, it } = require('node:test')
const assert = require('assert')
const nock = require('nock')
const mixinsAfter = require('../lib/mixins_after')
const Cache = require('../lib/cache')
const _got = require('got')

function got (url, args) {
  return _got(url, Object.assign({ retry: 0 }, args))
}

describe('mixins after', function () {
  it('resolve-href', async function () {
    const mixin = mixinsAfter.find(m => m.id === 'resolve-href')
    const env = {
      src: 'http://example.com/test/',
      result: {
        snippets: [
          { href: '/img/foo.png' },
          { href: 'img/bar.png' },
          { href: '//example.com/baz.png' },
          { href: 'http://example.com/test.png' },
          { href: '' }
        ]
      }
    }

    await mixin.fn(env)
    assert.deepStrictEqual(
      env.result.snippets,
      [
        { href: 'http://example.com/img/foo.png' },
        { href: 'http://example.com/test/img/bar.png' },
        { href: 'http://example.com/baz.png' },
        { href: 'http://example.com/test.png' },
        { href: '' }
      ]
    )
  })

  it('resolve-href should drop unsafe protocols', async function () {
    const mixin = mixinsAfter.find(m => m.id === 'resolve-href')
    const safe = [
      { href: 'https://example.com/player', type: 'text/html' },
      { href: 'data:image/png;base64,AAAA', type: 'image' },
      { href: 'data:image/png;base64,AAAA', type: 'image/png' },
      { href: null, type: 'text/html', html: '<b>rich</b>' }
    ]
    const env = {
      src: 'http://example.com/test/',
      result: {
        snippets: [
          ...safe,
          { href: 'javascript:alert(1)', type: 'text/html' },
          { href: ' JavaScript:alert(1)', type: 'text/html' },
          { href: 'java\nscript:alert(1)', type: 'text/html' },
          { href: 'javascript:alert(1)', type: 'image' },
          { href: 'data:text/html,foo', type: 'text/html' },
          { href: 'data:text/html,foo' },
          { href: 'file:///etc/passwd', type: 'image' }
        ]
      }
    }

    await mixin.fn(env)
    assert.deepStrictEqual(env.result.snippets, safe)
  })

  it('ssl-force', async function () {
    const mixin = mixinsAfter.find(m => m.id === 'ssl-force')
    const env = {
      result: {
        snippets: [
          { href: 'https://example.com', tags: [] },
          { href: 'http://example.com', tags: [] }
        ]
      }
    }

    await mixin.fn(env)
    assert.deepStrictEqual(env.result.snippets[0].tags, ['ssl'])
    assert.deepStrictEqual(env.result.snippets[1].tags, [])
  })

  it('merge', async function () {
    const mixin = mixinsAfter.find(m => m.id === 'merge')
    const env = {
      result: {
        snippets: [
          { href: 'http://example.com/1', tags: ['a', 'b'], media: { width: 10 } },
          { href: 'http://example.com/1', tags: ['c', 'd'], media: { height: 20 } },
          { href: 'http://example.com/2', tags: ['d', 'e'], media: { height: 30 } }
        ]
      }
    }

    await mixin.fn(env)
    assert.deepStrictEqual(
      env.result.snippets,
      [
        { href: 'http://example.com/1', tags: ['a', 'b', 'c', 'd'], media: { width: 10, height: 20 } },
        { href: 'http://example.com/2', tags: ['d', 'e'], media: { height: 30 } }
      ]
    )
  })

  it('set-autoplay', async function () {
    const mixin = mixinsAfter.find(m => m.id === 'set-autoplay')
    const env = {
      config: {},
      result: {
        snippets: [
          { href: 'http://example.com/1', tags: ['player', 'autoplay'], media: {}, type: 'text/html' },
          { href: 'http://example.com/1', tags: ['player'], media: {}, type: 'non/html' }
        ]
      }
    }

    await mixin.fn(env)
    assert.strictEqual(env.result.snippets[0].media.autoplay, 'autoplay=1')
    assert.deepStrictEqual(env.result.snippets[1].media, {})
  })

  it('convert-str-int', async function () {
    const mixin = mixinsAfter.find(m => m.id === 'convert-str-int')
    const env = {
      result: {
        snippets: [
          { media: { width: '10', height: '20', duration: '30', foo: '40' } },
          { media: { width: 11 } },
          { media: { width: 'foo', height: 12 } }
        ]
      }
    }

    await mixin.fn(env)
    assert.deepStrictEqual(env.result.snippets[0].media, { width: 10, height: 20, duration: 30, foo: '40' })
    assert.deepStrictEqual(env.result.snippets[1].media, {})
    assert.deepStrictEqual(env.result.snippets[2].media, {})
  })

  it('image-size connection error', async function () {
    const mixin = mixinsAfter.find(m => m.id === 'image-size')
    const env = {
      self: { __options__: { cache: new Cache() } },
      result: {
        snippets: [
          { type: 'image', media: {}, href: 'badurlbadurlbadurlbadurl.png' }
        ]
      }
    }

    await assert.rejects(
      mixin.fn(env),
      /(Invalid URI|ENOTFOUND)/
    )
  })

  it('image-size cache', async function () {
    const mixin = mixinsAfter.find(m => m.id === 'image-size')
    const env = {
      self: {
        __options__: {
          cache: {
            get: () => Promise.resolve({
              ts: Date.now(),
              ttl: 1000,
              dimensions: { width: 1, height: 1, wUnits: 'px', hUnits: 'px' }
            })
          }
        }
      },
      result: {
        snippets: [
          { type: 'image', media: {}, href: 'badurlbadurlbadurlbadurl.png' }
        ]
      }
    }

    await mixin.fn(env)
    assert.deepStrictEqual(
      env.result.snippets[0].media,
      { width: 1, height: 1 }
    )
  })

  it('image-size cache get error', async function () {
    const mixin = mixinsAfter.find(m => m.id === 'image-size')
    const env = {
      self: {
        __options__: {
          cache: {
            get: () => Promise.reject(new Error('err'))
          }
        }
      },
      result: {
        snippets: [
          { type: 'image', href: 'http://example.com/1.jpg' }
        ]
      }
    }

    await assert.rejects(
      mixin.fn(env),
      { message: 'err' }
    )
  })

  it('image-size cache set error', async function () {
    // 1x1 transparent gif
    const demoImage = Buffer.from('R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==', 'base64')
    const server = nock('http://example.com')
      .get('/1.jpg')
      .reply(200, demoImage)

    const mixin = mixinsAfter.find(m => m.id === 'image-size')
    const env = {
      self: {
        __options__: {
          cache: {
            get: () => Promise.resolve(),
            set: () => Promise.reject(new Error('err'))
          }
        }
      },
      result: {
        snippets: [
          { type: 'image', href: 'http://example.com/1.jpg' }
        ]
      }
    }

    await assert.rejects(
      mixin.fn(env),
      { message: 'err' }
    )
    server.done()
  })

  it('image-size', async function () {
    // 1x1 transparent gif
    const demoImage = Buffer.from('R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==', 'base64')
    const badImage = Buffer.from('0000', 'base64')

    const server = nock('http://example.com')
      .get('/1.jpg')
      .reply(200, demoImage)
      .get('/2.png')
      .reply(200, demoImage)
      .get('/3.svg')
      .reply(200, '<svg width="5in" height="4px"></svg>')
      .get('/4.svg')
      .reply(200, '<svg width="1px" viewbox="0 0 100 50">')
      .get('/5.jpg')
      .reply(200, badImage)

    const mixin = mixinsAfter.find(m => m.id === 'image-size')
    const env = {
      self: { __options__: { cache: new Cache() } },
      result: {
        snippets: [
          { type: 'image', media: {}, href: 'http://example.com/1.jpg' },
          { type: 'image', href: 'http://example.com/2.png' },
          { type: 'image', media: {}, href: 'http://example.com/2.zzz' },
          { type: 'test', media: {}, href: 'http://example.com/3.zzz' },
          { type: 'image', media: { width: 10, height: 20 }, href: 'http://example.com/4.zzz' },
          { type: 'image', href: 'http://example.com/3.svg' },
          { type: 'image', href: 'http://example.com/4.svg' },
          { type: 'image', href: 'http://example.com/5.jpg' }
        ]
      }
    }

    await mixin.fn(env)
    server.done()

    assert.deepStrictEqual(env.result.snippets[0].media, { width: 1, height: 1 })
    assert.deepStrictEqual(env.result.snippets[1].media, { width: 1, height: 1 })
    assert.deepStrictEqual(env.result.snippets[2].media, {})
    assert.deepStrictEqual(env.result.snippets[3].media, {})
    assert.deepStrictEqual(env.result.snippets[4].media, { width: 10, height: 20 })
    assert.ok(!env.result.snippets[5].media)
    assert.deepStrictEqual(env.result.snippets[6].media, { width: 1, height: 0.5 })
    assert.ok(!env.result.snippets[7].media)
  })

  it('mime-detect', async function () {
    const server = nock('http://example.com')
      .head('/test/foo.bar')
      .reply(200, '', {
        'content-type': 'text/html'
      })
      .head('/test/bar.zzz')
      .reply(200, '', {
        'content-type': ''
      })

    const mixin = mixinsAfter.find(m => m.id === 'mime-detect')
    const env = {
      self: {
        request: got
      },
      result: {
        snippets: [
          { media: {}, href: 'http://example.com/test/foo.bar', tags: [] },
          { media: {}, href: 'http://example.com/test/bar.zzz' },
          { media: {}, href: 'http://example.com/test/baz.mp4' },
          { media: {}, href: 'http://example.com/test/baz.mp4', type: 'old/test-type' }
        ]
      }
    }

    await mixin.fn(env)
    server.done()

    assert.strictEqual(env.result.snippets.length, 3)
    assert.strictEqual(env.result.snippets[0].type, 'text/html')
    assert.deepStrictEqual(env.result.snippets[0].tags, ['html5'])
    assert.strictEqual(env.result.snippets[1].type, 'video/mp4')
    assert.strictEqual(env.result.snippets[2].type, 'old/test-type')
  })

  it('mime-detect bad response', async function () {
    const server = nock('http://example.com')
      .head('/test/foo.bar')
      .reply(500, '')

    const mixin = mixinsAfter.find(m => m.id === 'mime-detect')
    const env = {
      self: {
        request: got
      },
      result: {
        snippets: [
          { media: {}, href: 'http://example.com/test/foo.bar' }
        ]
      }
    }

    await assert.rejects(
      mixin.fn(env),
      /Mime-detect mixin after handler: Bad response code: 500/
    )
    server.done()
  })

  it('mime-detect connection error', async function () {
    const mixin = mixinsAfter.find(m => m.id === 'mime-detect')
    const env = {
      self: {
        request: url => got(url, { retry: 0 })
      },
      result: {
        snippets: [
          { media: {}, href: '!@#$%^&*' }
        ]
      }
    }

    await assert.rejects(
      mixin.fn(env),
      /Invalid URL/
    )
  })
})
