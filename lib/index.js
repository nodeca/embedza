'use strict'

const { ClientRequest } = require('node:http')
const { isPlainObject, merge } = require('./utils')
const Cache = require('./cache')
const fetchers = require('./fetchers')
const mixins = require('./mixins')
const mixinsAfter = require('./mixins_after')
const urlLib = require('url')
const domainsConf = require('../config/domains_conf.json')
const templates = require('./templates')
// const fs          = require('fs');
const debug = require('debug')('embedza:common')
const got = require('got')

const pkg = require('../package.json')
const defaultAgent = `${pkg.name}/${pkg.version} (+https://github.com/nodeca/embedza)`

// Load custom domains
const domains = require('./domains/')

// Join generic domains from config
// domains = domains.concat(yaml.safeLoad(fs.readFileSync(path.join(__dirname, '..', 'config', 'generic.yml'))) || []);

function escapeRe (str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function withDefaults (options, defaults) {
  const result = Object.assign({}, options)
  for (const key of Object.keys(defaults)) {
    if (result[key] === undefined) result[key] = defaults[key]
  }
  return result
}

function values (obj) {
  return Object.keys(obj).map(key => obj[key])
}

// Expand plugin names and wildcards, keeping the first occurrence of each plugin.
function expandPlugins (plugins, registry) {
  const result = new Set()

  for (const plugin of plugins) {
    if (plugin === '*') {
      for (const id of Object.keys(registry)) result.add(registry[id])
    } else if (typeof plugin === 'string') {
      result.add(registry[plugin])
    } else {
      result.add(plugin)
    }
  }

  return [...result]
}

// Create Embedza instance
//
// options:
//
// - enabledProviders ([String]|Boolean) - optional, array of enabled providers
//   or `true` for all providers, default `true`
// - cache (Cache) - optional, custom cache class, default `new Cache()`
// - request - default options for `got` in `.request()` method
//
function Embedza (options) {
  debug('init')

  this.__options__ = merge({
    enabledProviders: true,
    // Default options for `got` in `.request()` method
    request: {
      retry: 1,         // Default (5) hangs too long
      timeout: 15 * 1000,
      headers: {
        'user-agent': defaultAgent
      }
    }
  }, options)

  // Supply missing cache methods without wrapping custom class instances.
  const cache = this.__options__.cache
  if (cache === undefined || isPlainObject(cache)) {
    this.__options__.cache = Object.assign(new Cache(), cache)
  }

  this.templates = Object.assign({}, templates)

  // User will request `inline` or `block` content form renderer.
  // Create alias for names match
  this.aliases = {
    block: ['player', 'rich']
  }

  this.__fetchers__ = {}
  this.__mixins__ = {}
  this.__mixinsAfter__ = {}
  this.__domains__ = []

  // Domains config cache
  this.__rulesCache__ = null

  // Init plugins

  fetchers.forEach(fetcher => this.addFetcher(fetcher))
  mixins.forEach(mixin => this.addMixin(mixin))
  mixinsAfter.forEach(mixinAfter => this.addMixinAfter(mixinAfter))
  domains.forEach(domain => this.addDomain(domain))

  // Deactivate some providers if needed
  if (Array.isArray(this.__options__.enabledProviders)) {
    // Disable all first
    this.forEach(domain => { domain.enabled = false })

    // Enable required and add missing providers
    this.__options__.enabledProviders.forEach(domain => {
      if (!this.__domains__[domain]) {
        this.addDomain(domain)
      } else {
        this.__domains__[domain].enabled = true
      }
    })
  }

  debug('init: done')
}

// Render url
//
// - url (String|Object) - content url or result of `.info()`
// - type ([String]|String) - format name or list of suitable formats by priority ('block', 'inline')
//
// returns (Promise):
//
//   - `result.html`
//   - `result.type`
//
Embedza.prototype.render = async function (url, type) {
  debug('render')

  if (!Array.isArray(type)) type = [type]

  // Replace aliases
  type = type.reduce((acc, t) => {
    if (this.aliases[t]) {
      this.aliases[t].forEach(type => acc.push({ type, alias: t }))
    } else {
      acc.push({ type: t })
    }

    return acc
  }, [])

  // If url is NOT string - no need to fetch, that's real data
  const data = typeof url === 'string' ? await this.info(url) : url

  debug('render: load done')

  if (!data) return null

  let tpl, html
  const tplData = Object.assign({}, data, {
    utils: {
      url: urlLib
    }
  })

  // Find and render suitable template

  for (let i = 0; i < type.length; i++) {
    tpl = this.templates[data.domain + '_' + type[i].type] || this.templates['default_' + type[i].type]

    if (tpl) {
      try {
        html = tpl(tplData)
        // If we can't render template (maybe not enough data) - use next
      } catch (__) {
        continue
      }

      debug('render: done')

      return {
        html: html == null ? '' : String(html).trim(),
        type: type[i].alias || type[i].type
      }
    }
  }

  return null
}

// Get data for URL
//
// - url (String) - resource URL
//
// Result fields (Promise):
//
// - domain (String) - domain plugin id ('youtube.com', 'vimeo.com', ...)
// - src (String) - source url
// - meta (Object)
//   - title
//   - description
//   - site
// - snippets ([Object])
//   - type (String)
//   - tags ([String])
//   - href (String)
//   - media (Object)
//   - html (String)
//
// Env fields:
//
// - src (String) - resource url
// - wl (Object)
// - config (Object) - additional domain config: autoplay parameter name, API key
// - data (Object) - fetchers result
// - result (Object) - see above
// - self (Embedza)
//
Embedza.prototype.info = async function (url) {
  debug('info')

  let urlObj
  try {
    urlObj = new URL(url)
  } catch {
    debug('info: skip - bad url')
    return null
  }

  // Require an explicit host even when URL would infer one from the path.
  const rest = url.trim().slice(urlObj.protocol.length)
  if (!urlObj.host || !rest.startsWith('//') || rest[2] === '/') return null

  // Sanitize auth params
  urlObj.username = ''
  urlObj.password = ''

  // Fill plugins environment
  const env = {
    src: urlObj.href,
    wl: null,
    config: null,
    data: {},
    result: {
      src: '',
      domain: '',
      meta: {},
      snippets: []
    },
    self: this
  }

  env.result.src = env.src

  // Create domains config cache if not created yet
  if (!this.__rulesCache__) {
    this.__buildCache__()
  }

  // Find domain plugin
  if (this.__rulesCache__.match && this.__rulesCache__.match.test(env.src)) {
    const rules = this.__rulesCache__.domains
    env.result.domain = Object.keys(rules).find(id => rules[id].match.test(env.src))
  }

  // If no domain plugin - stop here
  if (!env.result.domain) {
    debug('info: skip - rule not found')
    return null
  }

  env.config = this.__domains__[env.result.domain].config

  // Get data from cache
  const data = await this.__options__.cache.get(url)

  if (data && data.info) {
    debug('info: done - from cache')
    return data.info
  }

  const domainPatterns = [env.result.domain, 'www.' + env.result.domain, '*.' + env.result.domain]

  // Try find domain in conf
  for (let i = 0; i < domainPatterns.length; i++) {
    if (domainsConf.domains[domainPatterns[i]]) {
      env.wl = domainsConf.domains[domainPatterns[i]]
      break
    }
  }

  const domainRules = this.__rulesCache__.domains[env.result.domain]

  // Run fetchers
  for (const fetcher of domainRules.fetchers) await fetcher.fn(env)
  // Run mixins
  for (const mixin of domainRules.mixins) await mixin(env)
  // Run mixins after
  for (const mixinAfter of domainRules.mixinsAfter) await mixinAfter(env)

  // Save fetched data in cache
  await this.__options__.cache.set(url, { info: env.result, ts: Date.now() })

  debug('info: done')
  return env.result
}

// Node can report a connection failure via both 'error' and the end() callback.
// Got 11 handles retries on 'error', but a second error from end() rejects the
// promise before the retry runs. Wrap only this request's next end() call.
// https://github.com/sindresorhus/got/issues/2469
function ignoreDuplicateEndError (req) {
  if (!(req instanceof ClientRequest) || req.writableEnded) return

  const end = req.end
  req.end = function (callback) {
    this.end = end
    if (typeof callback !== 'function') return end.apply(this, arguments)

    let failed = false
    this.once('error', () => { failed = true })
    return end.call(this, err => {
      if (err && failed) return
      callback(err)
    })
  }
}

// Make request
//
// Params - see https://github.com/sindresorhus/got, main are:
//
// - url (String) - request url
// - options (Object)
//   - method (String) - optional, 'GET', 'HEAD', 'POST', ..., default 'GET'
//   - ...
//
// Returns (Promise), see https://github.com/sindresorhus/got, main are:
//
// - statusCode,
// - body
// - statusMessage
// - ...
//
// You can override this method with `() => Promise.reject(503)` to force work
// from cache only.
//
Embedza.prototype.request = function (url, options) {
  return got(url, merge({}, this.__options__.request, options))
    .on('request', ignoreDuplicateEndError)
}

// Add data fetcher
//
// - options (Object)
//   - id (String) - fetcher id
//   - priority (Number) - optional, run priority, default `0`
//   - fn (Function) - fetcher handler - `async function (env)`
//
Embedza.prototype.addFetcher = function (options) {
  this.__fetchers__[options.id] = withDefaults(options, {
    priority: 0
  })

  // Clear domains match cache
  this.__rulesCache__ = null
}

// Add mixin (data handler)
//
// - options (Object)
//   - id (String) - mixin id
//   - fn (Function) - mixin handler - `async function (env)`
//
Embedza.prototype.addMixin = function (options) {
  this.__mixins__[options.id] = options.fn

  // Clear domains match cache
  this.__rulesCache__ = null
}

// Add mixin after handler
//
// - options (Object)
//   - id (String) - post id
//   - fn (Function) - post handler - `async function (env)`
//
Embedza.prototype.addMixinAfter = function (options) {
  this.__mixinsAfter__[options.id] = options.fn

  // Clear domains match cache
  this.__rulesCache__ = null
}

// Enable domain with default rules or add custom one
//
// - options (Object|String)
//   - id (String) - provider ID (`youtube.com`)
//   - match ([RegExp]|RegExp) - patterns to match
//   - fetchers ([String|Function|Object]) - optional, array of fetchers dependency
//   - mixins ([String|Function]) - optional, array of mixins dependency
//   - mixinsAfter ([String|Function]) - optional, array of mixins after dependency
//   - config (Object) - additional config: autoplay parameter name, API key
//
Embedza.prototype.addDomain = function (options) {
  // If options is string `embedza.addDomain('example.com')` - convert to object
  if (typeof options === 'string') {
    options = {
      id: options
    }
  }

  const domainOptions = withDefaults(options, {
    fetchers: ['*'],
    mixins: ['*'],
    mixinsAfter: ['*'],
    match: [
      new RegExp(`^https?://(?:www\\.)?${escapeRe(options.id)}.*`)
    ],
    enabled: this.__options__.enabledProviders === true || this.__options__.enabledProviders.indexOf(options.id) !== -1,
    config: {}
  })

  if (!Array.isArray(domainOptions.match)) domainOptions.match = [domainOptions.match]

  this.__domains__[domainOptions.id] = domainOptions

  // Clear domains cache
  this.__rulesCache__ = null
}

// Iterate through domains to modify it
//
// - fn (Function) - `function (domain)`
//
Embedza.prototype.forEach = function (fn) {
  values(this.__domains__).forEach(fn)
  // Clear domains match cache
  this.__rulesCache__ = null
}

// Get domain rule by name
//
// - name (String) - rule name
//
Embedza.prototype.rule = function (name) {
  return this.__domains__[name]
}

// Create domains config cache
//
Embedza.prototype.__buildCache__ = function () {
  debug('__buildCache__')

  this.__rulesCache__ = {
    domains: {}, // domains with joined matchers and expanded fetchers, mixins and mixinsAfter
    match: null // RegEx to check if any domains match
  }

  values(this.__domains__).forEach(domain => {
    if (!domain.enabled) {
      return // continue
    }

    // Wrap custom fetcher functions with the default priority.
    const customFetchers = domain.fetchers.map(fetcher =>
      typeof fetcher === 'function' ? { priority: 0, fn: fetcher } : fetcher
    )

    const cache = {
      match: new RegExp(domain.match.map(re => `(${re.source})`).join('|'), 'i'),
      fetchers: expandPlugins(customFetchers, this.__fetchers__),
      mixins: expandPlugins(domain.mixins, this.__mixins__),
      mixinsAfter: expandPlugins(domain.mixinsAfter, this.__mixinsAfter__)
    }

    // Fetcher objects without a priority run last.
    cache.fetchers.sort(({ priority: a = Infinity }, { priority: b = Infinity }) => a - b)

    // Add to cache
    this.__rulesCache__.domains[domain.id] = cache
  })

  // Compile match pattern for all domains
  const patterns = values(this.__rulesCache__.domains).map(domain => `(${domain.match.source})`)
  this.__rulesCache__.match = new RegExp(patterns.join('|'), 'i')

  debug('__buildCache__: done')
}

module.exports = Embedza
