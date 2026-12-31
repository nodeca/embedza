// Data handlers (mixins after)
//
// TODO: probably need define priority
//
'use strict'

const { merge } = require('./utils')
const path = require('path')
const size = require('probe-image-size')
const EmbedzaError = require('./utils/error')
const debug = require('debug')('embedza:mixins_after')

const mixinsAfter = []

// Parse relative links without inheriting the page's protocol or path.
const base = 'relative://'

// Resolve snippet's href
//
// - '/img/icon.png' -> 'http://example.com/img/icon.png'
// - '//example.com/img/icon.png' -> 'http(s)://example.com/img/icon.png'
//
mixinsAfter.push({
  id: 'resolve-href',
  fn: async function resolve_href_after_mixin (env) {
    debug('resolve-href')

    env.result.snippets = env.result.snippets.filter(snippet => {
      if (!snippet.href) return true

      let { protocol } = new URL(snippet.href, base)
      if (protocol === 'relative:') {
        const urlObj = new URL(snippet.href, env.src)
        snippet.href = urlObj.href
        protocol = urlObj.protocol
      }

      // Drop `javascript:` and other unsafe links, but keep inline images
      if (protocol === 'data:') return /^image(\/|$)/.test(snippet.type)
      return protocol === 'http:' || protocol === 'https:'
    })

    debug('resolve-href: done')
  }
})

// Detect content-type of snippet (if not defined yet)
//
mixinsAfter.push({
  id: 'mime-detect',
  fn: async function mime_detect_after_mixin (env) {
    debug('mime-detect')

    for (const snippet of env.result.snippets) {
      // If type already defined - skip
      if (snippet.type) continue

      // Get path without get params
      const pathname = new URL(snippet.href, base).pathname

      if (pathname) {
        // Get extension
        const ext = path.extname(pathname)

        // Detect type by extension
        snippet.type = ({
          '.mp4': 'video/mp4',
          '.ogg': 'video/ogg',
          '.webm': 'video/webm'
        })[ext]
      }

      if (snippet.type) continue

      debug('mime-detect: request ' + snippet.href)

      // Request content headers

      let response

      try {
        response = await env.self.request(snippet.href, { method: 'HEAD' })
      } catch (err) {
        // err.response.statusCode - got v10+
        // err.statusCode - old stuff (got v9-, request) that may be passed as a request option
        const statusCode = err.statusCode || (err.response || {}).statusCode

        if (statusCode) {
          throw new EmbedzaError(
            `Mime-detect mixin after handler: Bad response code: ${statusCode}`,
            'EHTTP',
            statusCode)
        }
        throw err
      }

      debug('mime-detect: request finish')

      // that should not happen
      /* c8 ignore start */
      if (response.statusCode !== 200) {
        throw new EmbedzaError(
          `Mime-detect mixin after handler: Bad response code: ${response.statusCode}`,
          'EHTTP',
          response.statusCode)
      }
      /* c8 ignore stop */

      snippet.type = response.headers['content-type'].split(';')[0]

      // If can't detect type - remove snippet
      if (!snippet.type) {
        env.result.snippets = env.result.snippets.filter(item => item !== snippet)
      }

      // Add tag html5 for html content
      if (snippet.type === 'text/html' && snippet.tags.indexOf('html5') === -1) {
        snippet.tags.push('html5')
      }
    }

    debug('mime-detect: done')
  }
})

// Add ssl tag for https snippets
//
mixinsAfter.push({
  id: 'ssl-force',
  fn: async function ssl_force_after_mixin (env) {
    debug('ssl-force')

    env.result.snippets.forEach(snippet => {
      if (snippet.href && new URL(snippet.href, base).protocol === 'https:' && snippet.tags.indexOf('ssl') === -1) {
        snippet.tags.push('ssl')
      }
    })

    debug('ssl-force: done')
  }
})

// Merge snippets by href
//
mixinsAfter.push({
  id: 'merge',
  fn: async function merge_after_mixin (env) {
    debug('merge')

    const snippets = Object.create(null)

    env.result.snippets.forEach(snippet => {
      const existing = snippets[snippet.href]
      if (!existing) {
        snippets[snippet.href] = snippet
        return // continue
      }

      const tags = (existing.tags || []).concat(snippet.tags || [])
      existing.tags = [...new Set(tags)]
      existing.media = merge(existing.media || {}, snippet.media)
    })

    env.result.snippets = Object.keys(snippets).map(href => snippets[href])

    debug('merge: done')
  }
})

// Load image dimensions by url
//
// - url (String)
// - cache (Object)
//
async function loadImageSize (url, cache) {
  const cacheKey = 'image#' + url
  const ttl = 24 * 60 * 60 * 1000 // 1 day

  // Try get image dimensions from cache
  const cached = await cache.get(cacheKey)
  // If image dimensions in cache and not expired - return it
  if (cached && cached.ts > Date.now() - ttl) return cached.dimensions

  // If no data in cache - fetch

  let dimensions

  try {
    dimensions = await size(url)
  } catch (err) {
    // Suppress errors for broken data, return `null` instead
    if (err.code === 'ECONTENT') return null
    throw err
  }

  // Save data to cache
  await cache.set(cacheKey, { dimensions, ts: Date.now() })

  return dimensions
}

// Load images size
//
mixinsAfter.push({
  id: 'image-size',
  fn: async function image_size_after_mixin (env) {
    debug('image-size')

    const supportedExt = ['.bmp', '.gif', '.jpg', '.jpeg', '.png', '.psd', '.tif', '.tiff', '.webp', '.svg']

    const queue = []

    // Filter snippets to fetch dimentions for

    for (const snippet of env.result.snippets) {
      if (snippet.type !== 'image') continue

      if (snippet.media && snippet.media.width && snippet.media.height) continue

      const ext = path.extname(new URL(snippet.href, base).pathname).toLowerCase()

      if (supportedExt.indexOf(ext) === -1) continue

      queue.push(snippet)
    }

    const uniqHrefs = [...new Set(queue.map(snippet => snippet.href))]

    const dimensions = {}

    await Promise.all(uniqHrefs.map(href => {
      debug(`image-size: load ${href}`)

      return loadImageSize(href, env.self.__options__.cache)
        .then(size => {
          dimensions[href] = size

          debug('image-size: load done')
        })
    }))

    // Pin dimentions to snippets
    for (const snippet of queue) {
      const sz = dimensions[snippet.href]

      if (!sz) continue // unrecognized image content

      // skip SVG with non-px dimensions
      if (sz.wUnits !== 'px' || sz.hUnits !== 'px') continue

      snippet.media = snippet.media || {}

      snippet.media.width = sz.width
      snippet.media.height = sz.height
    }

    debug('image-size: done')
  }
})

// Set autoplay parameter to `snippet.media`
//
mixinsAfter.push({
  id: 'set-autoplay',
  fn: async function set_autoplay_after_mixin (env) {
    debug('set-autoplay')

    env.result.snippets.forEach(snippet => {
      if (snippet.type !== 'text/html' ||
          snippet.tags.indexOf('player') === -1 ||
          snippet.tags.indexOf('autoplay') === -1) {
        return // continue
      }

      snippet.media.autoplay = 'autoplay=1'
    })

    debug('set-autoplay: done')
  }
})

function isFinitePositive (val) {
  return typeof val === 'number' && isFinite(val) && val > 0
}

// Convert 'width', 'height' and 'duration' to float and remove bad values
//
mixinsAfter.push({
  id: 'convert-str-int',
  fn: async function convert_str_int_after_mixin (env) {
    debug('convert-str-int')

    const fields = ['width', 'height', 'duration']

    env.result.snippets.forEach(snippet => {
      fields.forEach(field => {
        if (snippet.media[field]) {
          snippet.media[field] = parseFloat(snippet.media[field])

          if (!isFinitePositive(snippet.media[field])) {
            delete snippet.media[field]
          }
        }

        // Delete `width` if `height` doesn't exists and vise versa
        if (!snippet.media.width || !snippet.media.height) {
          if (snippet.media.width) delete snippet.media.width
          if (snippet.media.height) delete snippet.media.height
        }
      })
    })

    debug('convert-str-int: done')
  }
})

module.exports = mixinsAfter
