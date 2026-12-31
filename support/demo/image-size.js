module.exports = async function (url) {
  const image = new window.Image()
  image.src = url
  try {
    await image.decode()
  } catch {
    return null
  }
  return { width: image.naturalWidth, height: image.naturalHeight, wUnits: 'px', hUnits: 'px' }
}
