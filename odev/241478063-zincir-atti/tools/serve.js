// Yerel sunucu: Vercel'deki düzenin aynısı. Kullanım: npm run dev
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { POST } from '../api/ask.js'

const FILES = { '/': ['index.html', 'text/html'], '/app.js': ['app.js', 'text/javascript'], '/style.css': ['style.css', 'text/css'], '/catalog.json': ['catalog.json', 'application/json'] }
const port = Number(process.env.PORT) || 4190

createServer(async (req, res) => {
  const { pathname } = new URL(req.url, 'http://x')
  if (pathname === '/api/ask' && req.method === 'POST') {
    const chunks = []
    for await (const c of req) chunks.push(c)
    const r = await POST(new Request('http://x/api/ask', { method: 'POST', body: Buffer.concat(chunks) }))
    return res.writeHead(r.status, { 'content-type': 'application/json' }).end(await r.text())
  }
  const f = FILES[pathname]
  if (!f) return res.writeHead(404).end()
  res.writeHead(200, { 'content-type': `${f[1]}; charset=utf-8` }).end(await readFile(new URL(`../${f[0]}`, import.meta.url)))
}).listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}`))
