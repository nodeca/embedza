import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'

const require = createRequire(import.meta.url)
const local = name => fileURLToPath(new URL(name, import.meta.url))

export default defineConfig({
  base: './',
  appType: 'mpa',
  server: { port: Number(process.env.PORT) || 3000 },
  plugins: [{
    name: 'embedza-api',
    configureServer (server) {
      server.middlewares.use('/api', require('./server.js'))
    }
  }],
  resolve: {
    alias: {
      // The browser overrides .request() and uses only the built-in templates.
      got: local('./empty.js'),
      'node:http': local('./empty.js'),
      url: local('./empty.js'),
      path: 'path-browserify',
      'probe-image-size': local('./image-size.js'),
      '../config/domains_conf.json': local('./domains.json')
    }
  }
})
