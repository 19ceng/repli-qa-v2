// Yerel deneme: npm run dev -> http://localhost:3000 (GEMINI_API_KEY ortamdan okunur)
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import handler from '../api/route.js';

const DOSYA = { '/': ['index.html', 'text/html'], '/catalog.json': ['catalog.json', 'application/json'] };

http.createServer(async (req, res) => {
  if (req.url === '/api/route') {
    let govde = '';
    for await (const parca of req) govde += parca;
    try { req.body = JSON.parse(govde); } catch { req.body = {}; }
    res.status = (kod) => { res.statusCode = kod; return res; };
    res.json = (v) => { res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(v)); };
    return handler(req, res);
  }
  const [ad, tur] = DOSYA[req.url] ?? [];
  if (!ad) { res.statusCode = 404; return res.end('yok'); }
  res.setHeader('content-type', `${tur}; charset=utf-8`);
  res.end(await readFile(new URL(`../${ad}`, import.meta.url)));
}).listen(3000, () => console.log('http://localhost:3000'));
