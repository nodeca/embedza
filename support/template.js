'use strict'

const { escapeHtml } = require('../lib/templates/utils')

module.exports = function renderPage ({ url, providers, block, inline, json, err }) {
  const alert = err ? `<div class="alert alert-danger" role="alert">${escapeHtml(err)}</div>` : ''

  return `<!DOCTYPE html>
<html>
  <head>
    <title>Embedza demo</title>
    <meta charset="UTF-8">
    <meta http-equiv="X-UA-Compatible" content="IE=edge">
    <meta name="viewport" content="width=device-width, initial-scale=1">

    <link rel="stylesheet" href="https://cdn.jsdelivr.net/bootstrap/3.3.5/css/bootstrap.css">
    <link rel="stylesheet" href="https://cdn.jsdelivr.net/fontawesome/4.7.0/css/font-awesome.min.css">
    <link rel="stylesheet" href="index.css">
    <script src="player.js"></script>

    <style>
      @media (min-width: 768px) {
        .container { max-width: 730px; }
      }
      body {
        padding-bottom: 20px;
        overflow: scroll;
      }
      .url-form {
        margin-top: 1em;
        margin-bottom: 2em;
      }
      .samples {
        font-size: 13px;
        margin-top: .5em;
      }
      .quicklink {
        display: block;
        color: #999;
      }
      .tab-content { margin-top: 15px; }
    </style>
  </head>
  <body>
    <div class="container">
      <h2>
        Embedza Demo
        <a class="fa fa-github pull-right" href="https://github.com/nodeca/embedza"
           target="_blank" style="color:inherit;text-decoration:none;"></a>
      </h2>
      <p>
        Convert links to known providers into embeddable html content
        (block or inline style). See docs how to add more domains.
      </p>

      <form class="url-form" method="get">
        <div class="form-group">
          <div class="input-group">
            <input id="url-input" class="form-control" type="text" name="url"
                   placeholder="https://www.youtube.com/watch?v=o0u4M6vppCI" value="${escapeHtml(url)}">
            <span class="input-group-btn">
              <button class="btn btn-primary" type="submit">Submit</button>
            </span>
          </div>
          <div class="samples">
            <a class="quicklink" href="?url=https://vimeo.com/channels/staffpicks/135373919"
               title="Click to see result">https://vimeo.com/channels/staffpicks/135373919</a>
            <a class="quicklink" href="?url=https://www.youtube.com/watch?v=AqHZJe6306k"
               title="Click to see result">https://www.youtube.com/watch?v=AqHZJe6306k</a>
          </div>
        </div>
      </form>

      ${alert}

      <ul class="nav nav-tabs" role="tablist">
        <li class="active" role="presentation"><a href="#tab-block" role="tab">Block</a></li>
        <li role="presentation"><a href="#tab-inline" role="tab">Inline</a></li>
        <li role="presentation"><a href="#tab-json" role="tab">JSON</a></li>
        <li class="pull-right" role="presentation"><a href="#tab-providers" role="tab">Providers</a></li>
      </ul>
      <div class="tab-content">
        <div id="tab-block" class="tab-pane active" role="tabpanel">${block || ''}</div>
        <div id="tab-inline" class="tab-pane" role="tabpanel">${inline || ''}</div>
        <div id="tab-json" class="tab-pane" role="tabpanel"><pre>${escapeHtml(json)}</pre></div>
        <div id="tab-providers" class="tab-pane" role="tabpanel">${providers.map(escapeHtml).join('<br>')}</div>
      </div>
    </div>

    <script>
      for (const tab of document.querySelectorAll('.nav-tabs a')) {
        tab.addEventListener('click', function (event) {
          event.preventDefault()
          document.querySelector('.nav-tabs .active').classList.remove('active')
          document.querySelector('.tab-content > .active').classList.remove('active')
          tab.parentElement.classList.add('active')
          document.querySelector(tab.hash).classList.add('active')
        })
      }
    </script>
  </body>
</html>`
}
