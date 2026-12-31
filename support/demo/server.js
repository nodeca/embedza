'use strict'

const Embedza = require('../../')
const renderDemo = require('./render')

const cache = {
  data: {},
  get: key => Promise.resolve(cache.data[key]),
  set: (key, value) => {
    cache.data[key] = value
    return Promise.resolve()
  }
}

const embedza = new Embedza({ cache })

module.exports = async function (req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { Allow: 'GET, HEAD' }).end()
    return
  }

  const { searchParams } = new URL(req.url, 'http://localhost')
  const result = await renderDemo(embedza, searchParams.get('url'))
  res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' })
  res.end(JSON.stringify(result))
}
