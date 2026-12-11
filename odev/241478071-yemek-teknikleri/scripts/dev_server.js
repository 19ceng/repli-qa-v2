// Yerel deneme: npm run dev  ->  http://localhost:3000  (/api/route aynı motoru kullanır)
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { answer } from '../src/service.js';

try { for (const l of readFileSync(new URL('../.env', import.meta.url), 'utf8').split('\n')) {
  const m = l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/); if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
} } catch { /* .env yok: LLM'siz çalışır */ }

createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/api/route') {
    let body = '';
    for await (const ch of req) body += ch;
    let q = url.searchParams.get('q') ?? '';
    try { if (body) q = JSON.parse(body).q; } catch { /* bozuk JSON -> boş soru */ }
    res.setHeader('content-type', 'application/json');
    return res.end(JSON.stringify(await answer(String(q ?? ''))));
  }
  res.setHeader('content-type', 'text/html; charset=utf-8');
  res.end(readFileSync(new URL('../public/index.html', import.meta.url)));
}).listen(3000, () => console.log('http://localhost:3000'));
