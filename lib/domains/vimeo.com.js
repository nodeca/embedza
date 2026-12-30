/// //////////////////////////////////////////////////////////////////////////
// Vimeo
//
'use strict'

const url = require('url')
const EmbedzaError = require('../utils/error')

const tpl = url.parse('https://vimeo.com/api/oembed.json?url=foobar', true, true)
delete tpl.search

module.exports = {
  id: 'vimeo.com',

  match: [
    /^https?:\/\/(?:www\.)?vimeo\.com\/./i,
    /^https?:\/\/player\.vimeo\.com\/\d+/i,
    /^https?:\/\/player\.vimeo\.com\/video\/\d+/i
  ],

  fetchers: [
    // Add a custom fetcher that retrieves only oembed data using a hardcoded
    // endpoint.
    //
    // The reason being that we have quite a lot of vimeo videos, and fetching
    // html page for each of them triggers a temporary 1-day ip+user-agent ban
    // with 429 status code.
    //
    // This way fetcher misses out on favicon and flashplayer urls, but this
    // data is not necessary to generate embedded videos with the templates
    // we have now.
    //
    async function vimeo_fetcher (env) {
      tpl.query.url = env.src

      let response

      try {
        response = await env.self.request(url.format(tpl))
      } catch (err) {
        // err.response.statusCode - got v10+
        // err.statusCode - old stuff (got v9-, request) that may be passed as a request option
        const statusCode = err.statusCode || (err.response || {}).statusCode

        if (statusCode) {
          throw new EmbedzaError(
            `Vimeo fetcher: Bad response code: ${statusCode}`,
            'EHTTP',
            statusCode)
        }
        throw err
      }

      // that should not happen
      /* c8 ignore start */
      if (response.statusCode !== 200) {
        throw new EmbedzaError(
          `Vimeo fetcher: Bad response code: ${response.statusCode}`,
          'EHTTP',
          response.statusCode)
      }
      /* c8 ignore stop */

      try {
        env.data.oembed = JSON.parse(response.body)
      } catch (__) {
        throw new EmbedzaError(
          "Vimeo fetcher: Can't parse oembed JSON response",
          'ECONTENT')
      }
    }
  ],

  mixinsAfter: [
    '*',
    async function (env) {
      const re = /^(.*?\/video\/\d+_)\d+(\.jpg|\.webp)$/

      const thumbnail = env.result.snippets.find(snippet => {
        return snippet.type === 'image' && snippet.tags.indexOf('thumbnail') !== -1 && re.test(snippet.href)
      })

      if (!thumbnail) return

      const desiredWidth = 480
      const resizedThumbnail = Object.assign({}, thumbnail, {
        tags: thumbnail.tags.slice(),
        media: Object.assign({}, thumbnail.media)
      })

      resizedThumbnail.href = resizedThumbnail.href.replace(re, '$1' + desiredWidth + '$2')
      resizedThumbnail.media.height = resizedThumbnail.media.height / resizedThumbnail.media.width * desiredWidth
      resizedThumbnail.media.width = desiredWidth

      env.result.snippets.push(resizedThumbnail)
    },
    async function (env) {
      env.result.snippets.forEach(snippet => {
        if (snippet.type !== 'text/html' ||
          snippet.tags.indexOf('player') === -1) {
          return // continue
        }

        snippet.media.autoplay = 'autoplay=1'
      })
    }
  ]
}
