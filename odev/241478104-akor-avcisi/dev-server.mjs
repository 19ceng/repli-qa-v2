// Yerel geliştirme sunucusu: Vercel'deki yapının aynısı (statik dosyalar + /api/route).
//   node dev-server.mjs   →  http://localhost:3000
import { createServer } from 'node:http';
import { existsSync, readFileSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('.', import.meta.url));
const ENV = join(ROOT, '.env');
if (existsSync(ENV)) {
  for (const line of readFileSync(ENV, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
  }
}
const { default: handler } = await import('./api/route.js'); // .env okunduktan sonra yüklenir

const PUBLIC = new Set(['/index.html', '/app.js', '/style.css', '/catalog.json']);
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };
const PORT = Number(process.env.PORT || 3000);

createServer(async (req, res) => {
  const path = req.url.split('?')[0];
  if (path === '/api/route') {
    let raw = '';
    for await (const chunk of req) { raw += chunk; if (raw.length > 4096) break; }
    const shim = {
      status(c) { res.statusCode = c; return shim; },
      setHeader: (k, v) => res.setHeader(k, v),
      json(b) { res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(b)); },
    };
    await handler({ method: req.method, body: raw }, shim);
    return;
  }
  const file = path === '/' ? '/index.html' : normalize(path).replace(/\\/g, '/');
  if (!PUBLIC.has(file)) { res.statusCode = 404; res.end('404'); return; }
  res.setHeader('content-type', TYPES[extname(file)]);
  res.end(readFileSync(join(ROOT, file)));
}).listen(PORT, () => console.log(`Akor Avcısı: http://localhost:${PORT}  (LLM: ${process.env.GEMINI_API_KEY ? 'açık' : 'anahtar yok'})`));
