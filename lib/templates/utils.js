'use strict'

const entities = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
}

function escapeHtml (value) {
  if (value == null) return ''
  return String(value).replace(/[&<>"']/g, ch => entities[ch])
}

function roundPercent (value) {
  if (!Number.isFinite(value)) return value

  // Multiplying by 10000 can round ties like 50.00055 down.
  const [digits, exponent = 0] = String(value).split('e')
  return Math.round(Number(`${digits}e${Number(exponent) + 4}`)) / 10000
}

module.exports = { escapeHtml, roundPercent }
