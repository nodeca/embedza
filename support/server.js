// Test and debug server
//
'use strict'

const http = require('node:http')
const path = require('node:path')
const { readFile } = require('node:fs/promises')
const Embedza = require('../')
const renderPage = require('./template')

const assets = new Map([
  ['/index.css', 'text/css'],
  ['/player.js', 'application/javascript']
])

const cache = {
  data: {},
  get: key => Promise.resolve(cache.data[key]),
  set: (key, value) => {
    cache.data[key] = value
    return Promise.resolve()
  }
}

const embedza = new Embedza({ cache })

const providers = []

embedza.forEach(rule => {
  if (rule.enabled) providers.push(rule.id)
})

async function renderDemo (url) {
  try {
    const info = await embedza.info(url)
    if (!info) throw new Error('Can not recognize url')

    const block = await embedza.render(info, 'block')
    const inline = await embedza.render(info, 'inline')

    return renderPage({
      url,
      providers,
      json: JSON.stringify(info, null, 4),
      block: block && block.html,
      inline: inline && inline.html
    })
  } catch (err) {
    return renderPage({ url, providers, err: err.toString() })
  }
}

const server = http.createServer(async (req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { Allow: 'GET, HEAD' }).end()
    return
  }

  try {
    const { pathname, searchParams } = new URL(req.url, 'http://localhost')

    if (pathname === '/') {
      const url = searchParams.get('url') || 'https://www.youtube.com/watch?v=o0u4M6vppCI'
      const html = await renderDemo(url)
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(html)
    } else if (assets.has(pathname)) {
      const data = await readFile(path.join(__dirname, '..', 'assets', pathname))
      res.writeHead(200, { 'Content-Type': `${assets.get(pathname)}; charset=utf-8` }).end(data)
    } else {
      res.writeHead(404).end()
    }
  } catch (err) {
    console.error(err)
    res.writeHead(500).end()
  }
})

if (require.main === module) {
  server.listen(process.env.PORT || 3000, () => {
    console.log(`Embedza listening at http://localhost:${server.address().port}`)
  })
}

module.exports = server
