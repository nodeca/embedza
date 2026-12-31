'use strict'

const { describe, it } = require('node:test')
const assert = require('assert')
const Embedza = require('..')
const nock = require('nock')

describe('API', function () {
  it('.addFetcher()', async function () {
    const embedza = new Embedza()

    embedza.addFetcher({
      id: 'test-fetcher',
      priority: -999,
      fn: () => Promise.reject(new Error('test fetcher error'))
    })

    embedza.addDomain('example.org')

    await assert.rejects(
      embedza.render('http://example.org/12345', 'block'),
      /test fetcher error/
    )
  })

  it('.addMixin()', async function () {
    const embedza = new Embedza()

    embedza.addMixin({
      id: 'test-mixin',
      fn: () => Promise.reject(new Error('test mixin error'))
    })

    // Mock `.request`
    embedza.request = () => Promise.resolve({
      statusCode: 200,
      body: '{}'
    })

    await assert.rejects(
      embedza.render('https://vimeo.com/channels/staffpicks/135373919', 'block'),
      /test mixin error/
    )
  })

  it('.addMixinAfter()', async function () {
    const embedza = new Embedza()

    embedza.addMixinAfter({
      id: 'test-mixin-after',
      fn: () => Promise.reject(new Error('test mixin after error'))
    })

    // Mock `.request`
    embedza.request = () => Promise.resolve({
      statusCode: 200,
      body: '{}'
    })

    await assert.rejects(
      embedza.render('https://vimeo.com/channels/staffpicks/135373919', 'block'),
      /test mixin after error/
    )
  })

  it('.rule()', function () {
    const embedza = new Embedza()

    embedza.addDomain('test.com')

    const rule = embedza.rule('test.com')

    assert.ok(rule.enabled)
    assert.strictEqual(rule.id, 'test.com')
  })

  it('.forEach() - disable domain', async function () {
    const embedza = new Embedza()

    embedza.forEach(function (domain) {
      if (domain.id === 'youtube.com') {
        domain.enabled = false
      }
    })

    // Mock `.request`
    embedza.request = () => Promise.resolve({
      statusCode: 200,
      body: '{}'
    })

    let res = await embedza.info('https://www.youtube.com/watch?v=jNQXAC9IVRw')
    assert.strictEqual(res, null)
    res = await embedza.info('https://vimeo.com/channels/staffpicks/135373919')
    assert.strictEqual(res.src, 'https://vimeo.com/channels/staffpicks/135373919')
  })

  it('Default user agent', async function () {
    const embedza = new Embedza()
    const server = nock('https://example.com')
      .get('/asd')
      .reply(function () {
        if (/^embedza/.test(this.req.headers['user-agent'])) return [200, '']
        return [503, '']
      })

    await embedza.request('https://example.com/asd')
    server.done()
  })

  it('Custom user agent', async function () {
    const embedza = new Embedza({
      request: {
        headers: {
          'user-agent': 'foobar'
        }
      }
    })
    const server = nock('https://example.com')
      .get('/asd')
      .reply(function () {
        if (/^foo/.test(this.req.headers['user-agent'])) return [200, '']
        return [503, '']
      })

    await embedza.request('https://example.com/asd')
    server.done()
  })

  describe('.addDomain()', function () {
    it('.addDomain() with domain name', async function () {
      const embedza = new Embedza()

      // Mock `.request`
      embedza.request = () => Promise.resolve({
        statusCode: 200,
        body: ''
      })

      let res = await embedza.info('https://example.com/')
      assert.strictEqual(res, null)

      embedza.addDomain('example.com')

      res = await embedza.info('https://example.com/')
      assert.strictEqual(res.src, 'https://example.com/')
    })

    it('.addDomain() should not match other domains with the same prefix', async function () {
      const embedza = new Embedza()

      embedza.request = () => Promise.resolve({ statusCode: 200, body: '' })
      embedza.addDomain('example.com')

      for (const url of [
        'https://example.com',
        'https://www.example.com/foo',
        'https://example.com:8080/foo',
        'https://example.com?foo',
        'https://example.com#foo'
      ]) {
        assert.ok(await embedza.info(url), url)
      }

      for (const url of [
        'https://example.com.evil.test/foo',
        'https://example.community/foo',
        'https://example.com-evil.test/foo',
        'https://example.com@evil.test/foo'
      ]) {
        assert.strictEqual(await embedza.info(url), null, url)
      }
    })

    it('.addDomain() disabled', async function () {
      const embedza = new Embedza({ enabledProviders: ['test.com', 'youtube.com'] })

      embedza.addDomain('example.com')

      const res = await embedza.info('https://example.com/asd')
      assert.strictEqual(res, null)
    })

    it('.addDomain() with options', async function () {
      const embedza = new Embedza()
      const server = nock('https://example.com')
        .get('/asd')
        .reply(200, `
          <head>
            <meta name="twitter:image" content="https://example.com/123.jpg">
            <meta name="twitter:image:width" content="222">
            <meta name="twitter:image:height" content="333">
          </head>
        `)

      embedza.addDomain({
        id: 'example.com',
        match: /^https?:\/\/example.com\/.*/,
        fetchers: [
          'meta',
          env => {
            env.result.fetchersExtraTest1 = true
            return Promise.resolve()
          },
          {
            fn: env => {
              env.result.fetchersExtraTest2 = true
              return Promise.resolve()
            },
            priority: 0
          }
        ],
        mixins: [
          'twitter-thumbnail',
          env => {
            env.result.mixinsExtraTest = true
            return Promise.resolve()
          }
        ],
        mixinsAfter: [
          'ssl-force',
          env => {
            env.result.mixinsAfterExtraTest = true
            return Promise.resolve()
          },
          'convert-str-int'
        ]
      })

      const res = await embedza.info('https://example.com/asd')
      assert.deepStrictEqual(res.snippets, [{
        type: 'image',
        href: 'https://example.com/123.jpg',
        tags: ['thumbnail', 'twitter', 'ssl'],
        media: { width: 222, height: 333 }
      }])

      assert.ok(res.fetchersExtraTest1)
      assert.ok(res.fetchersExtraTest2)
      assert.ok(res.mixinsExtraTest)
      assert.ok(res.mixinsAfterExtraTest)

      server.done()
    })
  })

  describe('.info()', function () {
    it('uses the default cache getter when only set is provided', async function () {
      let saved
      const embedza = new Embedza({ cache: { set (key, data) { saved = data.info } } })
      embedza.addDomain({ id: 'example.com', fetchers: [], mixins: [], mixinsAfter: [] })

      const result = await embedza.info('https://example.com/')
      assert.strictEqual(saved, result)
    })

    it('from cache', async function () {
      const embedza = new Embedza({
        cache: {
          get: () => Promise.resolve({ info: { foo: 'bar' } })
        },
        enabledProviders: ['test.com']
      })

      const res = await embedza.info('http://test.com/bla')
      assert.deepStrictEqual(res, { foo: 'bar' })
    })

    it('from cache with error', async function () {
      const embedza = new Embedza({
        cache: {
          get: () => Promise.reject(new Error('err'))
        },
        enabledProviders: ['test.com']
      })

      await assert.rejects(
        embedza.info('http://test.com/bla'),
        { message: 'err' }
      )
    })

    it('bad url', async function () {
      const embedza = new Embedza()

      const res = await embedza.info('badurl')
      assert.ok(!res)
    })
  })

  describe('.render()', function () {
    it('inline', async function () {
      const embedza = new Embedza({ enabledProviders: ['example.com'] })
      const server = nock('https://example.com')
        .get('/asd')
        .reply(200, '<head><meta name="title" value="test"></head>')

      const res = await embedza.render('https://example.com/asd', 'inline')

      server.done()

      assert.strictEqual(
        res.html,
        '<a class="ez-domain-example_com ez-inline" target="_blank" ' +
        'href="https://example.com/asd" rel="nofollow">test</a>'
      )
    })

    it('not enough data', async function () {
      const embedza = new Embedza({ enabledProviders: ['example.com'] })
      const server = nock('https://example.com')
        .get('/asd')
        .reply(200, '')

      const res = await embedza.render('https://example.com/asd', ['player', 'rich', 'test'])
      assert.ok(!res)
      server.done()
    })

    it('inline with info', async function () {
      const embedza = new Embedza()

      const res = await embedza.render({ domain: 'a', src: 'b', meta: { title: 'c' } }, 'inline')

      assert.strictEqual(
        res.html,
        '<a class="ez-domain-a ez-inline" target="_blank" href="b" rel="nofollow">c</a>'
      )
    })

    it('retries a failed DNS lookup and preserves the original error', async function () {
      let attempts = 0
      const embedza = new Embedza({
        enabledProviders: ['example.invalid'],
        request: {
          lookup (hostname, options, callback) {
            attempts++
            const error = Object.assign(new Error('DNS lookup failed'), { code: 'ENOTFOUND' })
            setImmediate(callback, error)
          }
        }
      })

      await assert.rejects(embedza.render('http://example.invalid/', 'inline'), { code: 'ENOTFOUND' })
      assert.strictEqual(attempts, 2)
    })

    it('bad url', async function () {
      const embedza = new Embedza({ enabledProviders: ['badurl.badurl'] })

      await assert.rejects(
        embedza.render('http://badurl.badurl/asd', 'inline'),
        /getaddrinfo ENOTFOUND badurl[.]badurl/
      )
    })

    // coverage
    it('input that prodices no data', async function () {
      const embedza = new Embedza()

      const res = await embedza.render(null)
      assert.strictEqual(res, null)
    })
  })
})
