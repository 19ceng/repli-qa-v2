// Yerel deneme sunucusu (Vercel'siz): node tools/dev_server.mjs → http://localhost:3000
// .env dosyasını okur; statik dosyaları ve POST /api/decide'ı sunar.
import { createServer } from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import { extname, join, normalize as pnorm } from 'node:path';
import { handleDecide } from '../src/handler.js';

if (existsSync('.env')) {
  for (const line of readFileSync('.env', 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
  }
}
const TYPES = { '.html': 'text/html; charset=utf-8', '.json': 'application/json; charset=utf-8', '.js': 'text/javascript' };
const PORT = Number(process.env.PORT || 3000);

createServer(async (req, res) => {
  if (req.url.startsWith('/api/decide') && req.method === 'POST') {
    let raw = '';
    for await (const ch of req) raw += ch;
    let body = {};
    try { body = JSON.parse(raw); } catch {}
    const out = await handleDecide(body);
    res.writeHead(200, { 'content-type': 'application/json' });
    return res.end(JSON.stringify(out));
  }
  const path = req.url.split('?')[0];
  const file = pnorm(join('.', path === '/' ? 'index.html' : path));
  if (file.startsWith('..') || !existsSync(file) || file.includes('.env')) { res.writeHead(404); return res.end('yok'); }
  res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'text/plain' });
  res.end(readFileSync(file));
}).listen(PORT, () => console.log(`İlk Yardım Radarı → http://localhost:${PORT}  (LLM: ${process.env.GEMINI_API_KEY ? 'açık' : 'KAPALI, yalnız keyword'})`));
