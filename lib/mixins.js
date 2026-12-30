// Data handlers (mixin)
//
'use strict'

const utils = require('./utils')
const { parseDocument, DomUtils } = require('htmlparser2')
const debug = require('debug')('embedza:mixins')

const mixins = []

function omitUndefined (obj) {
  const result = {}
  for (const key of Object.keys(obj)) {
    if (obj[key] !== undefined) result[key] = obj[key]
  }
  return result
}

// Fill result meta
//
mixins.push({
  id: 'meta',
  fn: async function meta_mixin (env) {
    debug('meta')

    // TODO: not implemented
    //
    //   - date
    //   - canonical
    //   - shortlink
    //   - category
    //   - keywords
    //   - author
    //   - author_url
    //   - copyright
    //   - license
    //   - license_url
    //   - duration
    //   - country-name
    //   - postal-code
    //   - street-address
    //   - region
    //   - locality
    //   - latitude
    //   - longitude
    //   - price
    //   - currency_code
    //   - brand
    //   - product_id
    //   - availability
    //   - quantity
    //

    let metaTitle = utils.findMeta(env.data.meta, 'title')

    // WordPress.com using title meta-tag incorrectly
    if (metaTitle && metaTitle.toLowerCase().indexOf('wordpress.com') !== -1) {
      metaTitle = null
    }

    env.result.meta.title =
      (env.data.oembed ? env.data.oembed.title : null) ||
      utils.findMeta(env.data.meta, ['twitter:title', 'og:title', 'dc.title', 'html-title']) ||
      metaTitle ||
      ''

    env.result.meta.site =
      (env.data.oembed ? (env.data.oembed.site_name || env.data.oembed.provider_name) : null) ||
      utils.findMeta(env.data.meta, ['og:site_name', 'twitter:site:value', 'twitter:site', 'application-name']) ||
      ''

    env.result.meta.description =
      (env.data.oembed ? env.data.oembed.description : null) ||
      utils.findMeta(env.data.meta, ['twitter:description', 'og:description', 'description']) ||
      ''

    debug('meta: done')
  }
})

// Extract data from twitter:image tag
//
mixins.push({
  id: 'twitter-thumbnail',
  fn: async function twitter_thumbnail_mixin (env) {
    debug('twitter-thumbnail')

    const card = utils.findMeta(env.data.meta, 'twitter:card')
    let imageHref

    // If 'twitter:card' is 'photo' - check whitelist
    if (card === 'photo' && !utils.wlCheck(env.wl, 'twitter.photo')) {
      debug('twitter-thumbnail: skip')
      return
    }

    if (card === 'gallery') {
      for (let i = 0; i < 4; i++) {
        imageHref = utils.findMeta(env.data.meta, ['twitter:image' + i + ':src', 'twitter:image' + i])

        if (imageHref) {
          env.result.snippets.push({
            type: 'image',
            href: imageHref,
            tags: ['thumbnail', 'twitter'],
            media: {}
          })
        }
      }
    }

    imageHref = utils.findMeta(env.data.meta, ['twitter:image:src', 'twitter:image'])

    if (imageHref) {
      env.result.snippets.push({
        type: 'image',
        href: imageHref,
        tags: ['thumbnail', 'twitter'],
        media: omitUndefined({
          width: utils.findMeta(env.data.meta, 'twitter:image:width'),
          height: utils.findMeta(env.data.meta, 'twitter:image:height')
        })
      })
    }

    debug('twitter-thumbnail: done')
  }
})

// Extract data from twitter:player tag
//
mixins.push({
  id: 'twitter-player',
  fn: async function twitter_player_mixin (env) {
    debug('twitter-player')

    if (!utils.wlCheck(env.wl, 'twitter.player')) {
      debug('twitter-player: done')
      return
    }

    const playerHref = utils.findMeta(env.data.meta, ['twitter:player:url', 'twitter:player:src', 'twitter:player'])

    if (!playerHref) {
      debug('twitter-player: skip')
      return
    }

    const snippet = {
      href: playerHref,
      tags: ['player', 'twitter', 'responsive'],
      media: omitUndefined({
        width: utils.findMeta(env.data.meta, 'twitter:player:width'),
        height: utils.findMeta(env.data.meta, 'twitter:player:height')
      })
    }

    // If html5 defined in whitelist - set type to `text/html`
    if (utils.wlCheck(env.wl, 'twitter.player', 'html5')) {
      snippet.tags.push('html5')
      snippet.type = 'text/html'
    }

    if (utils.wlCheck(env.wl, 'twitter.player', 'autoplay')) {
      snippet.tags.push('autoplay')
    }

    env.result.snippets.push(snippet)

    debug('twitter-player: done')
  }
})

// Extract data from og:video tag
//
mixins.push({
  id: 'og-player',
  fn: async function og_player_mixin (env) {
    debug('og-player')

    if (!utils.wlCheck(env.wl, 'og.video')) {
      debug('og-player: done')
      return
    }

    const playersMeta = utils.groupMeta(env.data.meta, 'og:video', ['og:video:url', 'og:video:src', 'og:video'])

    if (playersMeta.length === 0) {
      debug('og-player: skip')
      return
    }

    let href

    playersMeta.forEach(playerMeta => {
      href = utils.findMeta(playerMeta, ['og:video:url', 'og:video:src', 'og:video'])

      if (!href) return // continue

      const snippet = {
        href,
        tags: ['player', 'og', 'responsive'],
        type: utils.findMeta(playerMeta, 'og:video:type'),
        media: omitUndefined({
          width: utils.findMeta(playerMeta, 'og:video:width'),
          height: utils.findMeta(playerMeta, 'og:video:height'),
          duration: utils.findMeta(playerMeta, 'og:video:duration')
        })
      }

      if (utils.wlCheck(env.wl, 'oembed.video', 'autoplay')) {
        snippet.tags.push('autoplay')
      }

      env.result.snippets.push(snippet)
    })

    debug('og-player: done')
  }
})

// Extract data from og:image tag
//
mixins.push({
  id: 'og-thumbnail',
  fn: async function og_thumbnail_mixin (env) {
    debug('og-thumbnail')

    const imagesMeta = utils.groupMeta(env.data.meta, 'og:image', ['og:image:url', 'og:image:src', 'og:image'])

    if (imagesMeta.length === 0) {
      debug('og-thumbnail: skip')
      return
    }

    let href

    imagesMeta.forEach(imageMeta => {
      href = utils.findMeta(imageMeta, ['og:image:url', 'og:image:src', 'og:image'])

      if (!href) return // continue

      env.result.snippets.push({
        type: 'image',
        href,
        tags: ['thumbnail', 'og'],
        media: omitUndefined({
          width: utils.findMeta(imageMeta, 'og:image:width'),
          height: utils.findMeta(imageMeta, 'og:image:height')
        })
      })
    })

    debug('og-thumbnail: done')
  }
})

function getIframeAttrs (oembed) {
  const doc = parseDocument(String(oembed.html5 || oembed.html || ''))
  const [iframe] = DomUtils.getElementsByTagName('iframe', doc, true, 1)
  return iframe && iframe.attribs
}

// Extract data from oembed.html tag
//
mixins.push({
  id: 'oembed-player',
  fn: async function oembed_player_mixin (env) {
    debug('oembed-player')

    if (!env.data.oembed || !utils.wlCheck(env.wl, 'oembed.video') || env.data.oembed.type !== 'video') {
      debug('oembed-player: skip')
      return
    }

    const iframe = getIframeAttrs(env.data.oembed)

    if (iframe && iframe.src) {
      const snippet = {
        type: 'text/html',
        href: iframe.src,
        tags: ['player', 'oembed', 'responsive', 'html5'],
        media: omitUndefined({
          width: env.data.oembed.width,
          height: env.data.oembed.height,
          duration: env.data.oembed.duration
        })
      }

      if (utils.wlCheck(env.wl, 'oembed.video', 'autoplay')) {
        snippet.tags.push('autoplay')
      }

      env.result.snippets.push(snippet)
    }

    debug('oembed-player: done')
  }
})

// Extract data from oembed.url tag
//
mixins.push({
  id: 'oembed-photo',
  fn: async function oembed_photo_mixin (env) {
    debug('oembed-photo')

    if (!env.data.oembed ||
        !utils.wlCheck(env.wl, 'oembed.photo') ||
        env.data.oembed.type !== 'photo' ||
        !env.data.oembed.url) {
      debug('oembed-photo: skip')
      return
    }

    env.result.snippets.push({
      type: 'image',
      href: env.data.oembed.url,
      tags: ['image', 'oembed'],
      media: omitUndefined({
        width: env.data.oembed.width,
        height: env.data.oembed.height
      })
    })

    debug('oembed-photo: done')
  }
})

// Extract data from oembed.icon_url tag
//
mixins.push({
  id: 'oembed-icon',
  fn: async function oembed_icon_mixin (env) {
    debug('oembed-icon')

    if (!env.data.oembed || !env.data.oembed.icon_url) {
      debug('oembed-icon: skip')
      return
    }

    env.result.snippets.push({
      type: 'image',
      href: env.data.oembed.icon_url,
      tags: ['image', 'oembed'],
      media: omitUndefined({
        width: env.data.oembed.icon_width,
        height: env.data.oembed.icon_height
      })
    })

    debug('oembed-icon: done')
  }
})

// Extract data from oembed.thumbnail_url tag
//
mixins.push({
  id: 'oembed-thumbnail',
  fn: async function oembed_thumbnail_mixin (env) {
    debug('oembed-thumbnail')

    if (!env.data.oembed || !env.data.oembed.thumbnail_url) {
      debug('oembed-thumbnail: skip')
      return
    }

    env.result.snippets.push({
      type: 'image',
      href: env.data.oembed.thumbnail_url,
      tags: ['thumbnail', 'oembed'],
      media: omitUndefined({
        width: env.data.oembed.thumbnail_width,
        height: env.data.oembed.thumbnail_height
      })
    })

    debug('oembed-thumbnail: done')
  }
})

// Extract data from oembed rich
//
mixins.push({
  id: 'oembed-rich',
  fn: async function oembed_rich_mixin (env) {
    debug('oembed-rich')

    if (!env.data.oembed || env.data.oembed.type !== 'rich' || !utils.wlCheck(env.wl, 'oembed.rich')) {
      debug('oembed-rich: skip')
      return
    }

    const snippet = {
      type: 'text/html',
      href: null,
      tags: ['oembed', 'rich'],
      html: '',
      media: omitUndefined({
        width: env.data.oembed.width,
        height: env.data.oembed.height
      })
    }

    if (utils.wlCheck(env.wl, 'oembed.rich', 'autoplay')) {
      snippet.tags.push('autoplay')
    }

    if (utils.wlCheck(env.wl, 'oembed.rich', 'reader')) {
      snippet.tags.push('reader')
    }

    if (utils.wlCheck(env.wl, 'oembed.rich', 'player')) {
      snippet.tags.push('player')
    }

    if (utils.wlCheck(env.wl, 'oembed.rich', 'html5')) {
      snippet.tags.push('html5')
    }

    const iframe = getIframeAttrs(env.data.oembed)

    if (!utils.wlCheck(env.wl, 'oembed.rich', 'inline') && iframe) {
      snippet.href = iframe.src

      if (!snippet.media.width && iframe.width) {
        snippet.media.width = iframe.width
      }

      if (!snippet.media.height && iframe.height) {
        snippet.media.height = iframe.height
      }
    } else {
      snippet.html = env.data.oembed.html5 || env.data.oembed.html
    }

    env.result.snippets.push(snippet)

    debug('oembed-rich: done')
  }
})

// Extract favicons
//
mixins.push({
  id: 'favicon',
  fn: async function favicon_mixin (env) {
    debug('favicon')

    if (!env.data.links) {
      debug('favicon: skip')
      return
    }

    const sizeRe = /^\d+x\d+$/i

    for (const rel of Object.keys(env.data.links)) {
      if (rel.indexOf('icon') === -1) continue

      for (const link of env.data.links[rel]) {
        const snippet = {
          type: link.type || 'image',
          href: link.href,
          tags: ['icon'],
          media: {}
        }

        if (sizeRe.test(link.sizes || '')) {
          const sz = link.sizes.toLowerCase().split('x')

          snippet.media = {
            width: parseInt(sz[0], 10),
            height: parseInt(sz[1], 10)
          }
        }

        env.result.snippets.push(snippet)
      }
    }

    debug('favicon: done')
  }
})

// Extract logo from meta
//
mixins.push({
  id: 'logo',
  fn: async function logo_mixin (env) {
    debug('logo')

    const logo = utils.findMeta(env.data.meta, 'logo')

    if (!logo) {
      debug('logo: skip')
      return
    }

    env.result.snippets.push({
      type: logo.type || 'image',
      href: logo.href || logo,
      tags: ['icon'],
      media: {}
    })

    debug('logo: done')
  }
})

module.exports = mixins
