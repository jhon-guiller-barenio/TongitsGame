const http = require('node:http'),
  fs = require('node:fs'),
  game = require('./api/game')
http
  .createServer(async (req, res) => {
    const path = req.url.split('?')[0]
    if (path === '/api/game') {
      let raw = ''
      for await (const chunk of req) {
        raw += chunk
        if (raw.length > 4096) {
          res.writeHead(413)
          return res.end()
        }
      }
      try {
        req.body = JSON.parse(raw)
      } catch {}
      return game(req, res)
    }
    const file = path === '/' ? 'index.html' : path.slice(1)
    if (!/^[\w.-]+\.(html|css|js|svg)$/.test(file)) {
      res.writeHead(404)
      return res.end()
    }
    fs.readFile(__dirname + '/public/' + file, (err, data) => {
      if (err) {
        res.writeHead(404)
        return res.end()
      }
      res.setHeader(
        'Content-Type',
        {
          html: 'text/html',
          js: 'text/javascript',
          css: 'text/css',
          svg: 'image/svg+xml',
        }[file.split('.').pop()],
      )
      res.end(data)
    })
  })
  .listen(process.env.PORT || 3000, '0.0.0.0', () =>
    console.log('Open http://localhost:' + (process.env.PORT || 3000)),
  )
