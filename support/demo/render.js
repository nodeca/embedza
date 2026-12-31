'use strict'

module.exports = async function renderDemo (embedza, url) {
  const providers = []
  embedza.forEach(rule => {
    if (rule.enabled) providers.push(rule.id)
  })

  try {
    const info = await embedza.info(url)
    if (!info) throw new Error('Can not recognize url')

    const block = await embedza.render(info, 'block')
    const inline = await embedza.render(info, 'inline')

    return { providers, info, block: block && block.html, inline: inline && inline.html }
  } catch (err) {
    return { providers, error: err.toString() }
  }
}
