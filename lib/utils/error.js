'use strict'

class EmbedzaError extends Error {
  constructor (message, code, statusCode) {
    super(message)
    this.name = this.constructor.name

    if (code) this.code = code
    if (statusCode) this.statusCode = statusCode
  }
}

module.exports = EmbedzaError
