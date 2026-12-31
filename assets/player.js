document.addEventListener('click', function (event) {
  const placeholder = event.target.closest('.ez-player-placeholder')
  if (!placeholder || event.target.closest('.ez-player-title')) return

  const player = placeholder.closest('.ez-player')
  if (!player || !player.dataset.placeholder) return

  event.preventDefault()
  placeholder.outerHTML = player.dataset.placeholder
})
