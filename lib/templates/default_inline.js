'use strict'

const { escapeHtml } = require('./utils')

module.exports = function (self) {
  const domain = self.domain.replace(/[.]/g, '_')

  return `<a class="ez-domain-${domain} ez-inline" target="_blank" href="${escapeHtml(self.src)}" rel="nofollow">${escapeHtml(self.meta.title)}</a>`
}
