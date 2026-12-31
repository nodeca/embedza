import Embedza from '../../index.js'
import renderDemo from './render.js'

const embedza = new Embedza()

embedza.request = async (url, options = {}) => {
  const response = await fetch(url, {
    method: options.method,
    signal: AbortSignal.timeout(15000)
  })
  return {
    statusCode: response.status,
    headers: Object.fromEntries(response.headers),
    body: await response.text()
  }
}

export default function render (url) {
  return renderDemo(embedza, url)
}
