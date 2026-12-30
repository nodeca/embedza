'use strict'

const { escapeHtml, roundPercent } = require('./utils')

module.exports = function (self) {
  const rich = self.snippets.find(snippet =>
    snippet.tags.indexOf('rich') !== -1 && snippet.tags.indexOf('html5') !== -1
  )

  const { width, height } = rich.media
  const aspectRatio = width && height ? height / width : 0
  const padding = roundPercent((aspectRatio || 0.75) * 100)
  const domain = self.domain.replace(/[.]/g, '_')

  return `

<div class="ez-rich ez-domain-${domain} ez-block" style="padding-bottom: ${padding}%;">
  <iframe class="ez-block-frame" src="${escapeHtml(rich.href)}"></iframe>
</div>`
}
