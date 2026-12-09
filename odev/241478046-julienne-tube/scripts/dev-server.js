// Yerel geliştirme sunucusu (Vercel CLI gerekmez): node scripts/dev-server.js → http://localhost:3000
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { existsSync, readFileSync } from 'node:fs';
import { join, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
// .env dosyasını basitçe yükle (bağımlılık yok)
if (existsSync(join(root, '.env'))) {
  for (const line of readFileSync(join(root, '.env'), 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
  }
}
const { default: route } = await import('../api/route.js');
const TYPES = { '.html': 'text/html; charset=utf-8', '.json': 'application/json', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' };

createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname === '/api/route') {
    let raw = '';
    for await (const chunk of req) raw += chunk;
    const shim = {
      setHeader: (k, v) => res.setHeader(k, v),
      status(c) { res.statusCode = c; return this; },
      json(o) { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(o)); },
    };
    return route({ method: req.method, query: Object.fromEntries(url.searchParams), body: raw ? JSON.parse(raw) : {} }, shim);
  }
  const file = join(root, url.pathname === '/' ? 'index.html' : url.pathname.slice(1));
  if (!file.startsWith(root) || /(^|[\\/])\./.test(url.pathname) || !existsSync(file)) { res.statusCode = 404; return res.end('404'); }
  res.setHeader('Content-Type', TYPES[extname(file)] || 'text/plain');
  res.end(await readFile(file));
}).listen(process.env.PORT || 3000, () => console.log(`JulienneTube → http://localhost:${process.env.PORT || 3000}`));
