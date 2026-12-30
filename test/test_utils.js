'use strict'

const { describe, it } = require('node:test')
const assert = require('assert')
const utils = require('../lib/utils')

describe('utils', function () {
  describe('.merge()', function () {
    it('merges nested options and replaces arrays without changing the defaults', function () {
      const defaults = { retry: { limit: 1, statusCodes: [408, 429] } }
      const options = { retry: { limit: undefined, statusCodes: [] } }
      const result = utils.merge({}, defaults, options)

      assert.deepStrictEqual(result.retry, { limit: 1, statusCodes: [] })
      assert.deepStrictEqual(defaults.retry.statusCodes, [408, 429])
      assert.notStrictEqual(result.retry.statusCodes, options.retry.statusCodes)
    })

    it('does not change prototypes or merge into inherited properties', function () {
      const parent = { headers: { accept: 'text/html' } }
      const target = Object.create(parent)
      const source = JSON.parse('{"__proto__":{"extra":true},"headers":{"test":1}}')

      utils.merge(target, source)
      assert.strictEqual(Object.getPrototypeOf(target), parent)
      assert.deepStrictEqual(target.headers, { test: 1 })
      assert.deepStrictEqual(parent.headers, { accept: 'text/html' })
    })
  })

  describe('.wlCheck()', function () {
    it('allow when record is string', function () {
      assert.ok(utils.wlCheck({
        test: {
          testIn: 'allow'
        }
      }, 'test.testIn'))
    })

    it('allow when record is array', function () {
      assert.ok(utils.wlCheck({
        test: {
          testIn: ['allow']
        }
      }, 'test.testIn'))
    })

    it('deny when record is string', function () {
      assert.ok(!utils.wlCheck({
        test: {
          testIn: 'deny'
        }
      }, 'test.testIn'))
    })

    it('deny when record is array', function () {
      assert.ok(!utils.wlCheck({
        test: {
          testIn: ['deny']
        }
      }, 'test.testIn'))
    })

    it('deny when record not exist', function () {
      assert.ok(!utils.wlCheck({}, 'test.testIn'))
    })
  })
})
