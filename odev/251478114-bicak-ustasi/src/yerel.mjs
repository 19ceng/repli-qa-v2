import http from 'node:http'; import { readFile } from 'node:fs/promises'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import sec from '../api/sec.mjs';
const KOK = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), TUR = { '.html': 'text/html; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.css': 'text/css; charset=utf-8', '.woff2': 'font/woff2' }, ACIK = ['/index.html', '/catalog.json', '/src/karar.mjs', '/src/arayuz.mjs', '/src/stil.css', '/src/archivo-latin-wdth-normal.woff2', '/src/archivo-latin-ext-wdth-normal.woff2'];
export const sunucu = http.createServer(async (i, y) => {
  const p = new URL(i.url, 'http://x').pathname.replace(/^\/$/, '/index.html');
  if (p === '/api/sec') { let g = ''; for await (const c of i) { g += c; if (g.length > 5000) break; } try { i.body = JSON.parse(g); } catch { i.body = {}; } y.status = (k) => { y.statusCode = k; return y; }; y.json = (v) => { y.setHeader('content-type', 'application/json'); y.end(JSON.stringify(v)); }; return sec(i, y); }
  if (!ACIK.includes(p)) { y.writeHead(404); return y.end(); }
  y.writeHead(200, { 'content-type': TUR[path.extname(p)] }); y.end(await readFile(KOK + p));
});
if (process.argv[1] === fileURLToPath(import.meta.url)) sunucu.listen(4200, '127.0.0.1', () => console.log('Bıçak Ustası: http://localhost:4200'));
