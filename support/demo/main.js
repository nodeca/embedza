import '../../assets/index.css'
import '../../assets/player.js'

for (const tab of document.querySelectorAll('.nav-tabs a')) {
  tab.addEventListener('click', function (event) {
    event.preventDefault()
    document.querySelector('.nav-tabs .active').classList.remove('active')
    document.querySelector('.tab-content > .active').classList.remove('active')
    tab.parentElement.classList.add('active')
    document.querySelector(tab.hash).classList.add('active')
  })
}

async function load (url) {
  if (import.meta.env.DEV) {
    const response = await fetch('/api?' + new URLSearchParams({ url }))
    if (!response.ok) throw new Error(response.statusText)
    return response.json()
  }

  const { default: render } = await import('./browser.js')
  return render(url)
}

const input = document.querySelector('#url-input')
input.value = new URLSearchParams(window.location.search).get('url') || input.placeholder

async function display () {
  const result = await load(input.value).catch(err => ({ error: err.toString() }))

  document.querySelector('#tab-providers').innerText = (result.providers || []).join('\n')
  document.querySelector('#tab-block').innerHTML = result.block || ''
  document.querySelector('#tab-inline').innerHTML = result.inline || ''
  document.querySelector('#tab-json pre').textContent = JSON.stringify(result.info, null, 4) || ''

  if (result.error) {
    const alert = document.querySelector('[role=alert]')
    alert.textContent = result.error
    alert.hidden = false
  }
}

display()
