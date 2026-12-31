'use strict'

const { escapeHtml, roundPercent } = require('./utils')

// Pick the first thumbnail closest to 480 px wide.
function findThumbnail (snippets) {
  let thumbnail
  let bestDistance = Infinity

  for (const snippet of snippets) {
    if (snippet.tags.indexOf('thumbnail') === -1) continue

    const distance = Math.abs((snippet.media.width || 0) - 480)
    if (!thumbnail || distance < bestDistance) {
      thumbnail = snippet
      bestDistance = Number.isNaN(distance) ? Infinity : distance
    }
  }

  return thumbnail
}

function formatDuration (duration) {
  const hours = Math.floor(duration / 3600)
  const minutes = Math.floor(duration / 60) % 60
  const seconds = duration % 60

  const parts = [minutes, seconds < 10 ? '0' + seconds : seconds]
  if (hours) parts.unshift(hours)
  return parts.join(':')
}

module.exports = function (self) {
  const player = self.snippets.find(snippet =>
    snippet.tags.indexOf('player') !== -1 && snippet.tags.indexOf('html5') !== -1
  )
  const thumbnail = findThumbnail(self.snippets)
  const { width, height, autoplay, duration } = player.media
  let href = player.href

  // Modify or set the autoplay parameter.
  if (autoplay) {
    const [key, value] = autoplay.split('=')
    const parts = new URL(href, 'relative://')

    parts.searchParams.set(key, value)
    href = parts.protocol === 'relative:'
      ? href.split(/[?#]/, 1)[0] + parts.search + parts.hash
      : parts.href
  }

  // Escape the URL inside the iframe, then the iframe inside data-placeholder.
  const placeholder = `<iframe class="ez-player-frame" src="${escapeHtml(href)}" allowfullscreen></iframe>`
  const padding = roundPercent(100 / width * height)
  const domain = self.domain.replace(/[.]/g, '_')

  const header = self.meta.title
    ? `
        <div class="ez-player-header">
          <div class="ez-player-title">
            ${escapeHtml(self.meta.title)}
          </div>
        </div>
      `
    : ''

  const durationLabel = duration > 0
    ? `
        <div class="ez-player-duration">${formatDuration(duration)}</div>
      `
    : ''

  return `

<div class="ez-player ez-domain-${domain} ez-block" data-placeholder="${escapeHtml(placeholder)}">
  <div class="ez-player-container"  style="padding-bottom: ${padding}%;">
    <a class="ez-player-placeholder" target="_blank" href="${escapeHtml(self.src)}" rel="nofollow">
      <div class="ez-player-picture" style="background-image: url('${escapeHtml(thumbnail.href)}');"></div>
      ${header}
      <div class="ez-player-button"></div>
      <div class="ez-player-logo"></div>
      ${durationLabel}
    </a>
  </div>
</div>`
}
