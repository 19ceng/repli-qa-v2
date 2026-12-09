// Yerel geliştirme sunucusu (bağımlılıksız): npm run dev -> http://localhost:3000
// Vercel'deki api/decide.js ile aynı handler'ı kullanır; .env varsa yükler.
import { createServer } from 'node:http';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { handleDecide } from './handler.js';
import { loadCatalog } from './catalog.js';
import { createLlmFromEnv } from './llm.js';

const root = fileURLToPath(new URL('..', import.meta.url));
if (existsSync(`${root}.env`)) process.loadEnvFile(`${root}.env`);

const catalog = loadCatalog();
const llm = createLlmFromEnv(process.env);
const timeoutMs = Number(process.env.ROUTER_TIMEOUT_MS) || undefined;
const STATIC = { '/': ['index.html', 'text/html'], '/index.html': ['index.html', 'text/html'], '/catalog.json': ['catalog.json', 'application/json'] };

createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname === '/api/decide') {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const body = req.method === 'POST' ? Buffer.concat(chunks) : undefined;
    const response = await handleDecide(new Request(url, { method: req.method, headers: req.headers, body }), { catalog, llm, timeoutMs });
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(await response.text());
    return;
  }
  const entry = STATIC[url.pathname];
  if (!entry) {
    res.writeHead(404).end('Bulunamadı');
    return;
  }
  res.writeHead(200, { 'content-type': `${entry[1]}; charset=utf-8` });
  res.end(readFileSync(`${root}${entry[0]}`));
}).listen(Number(process.env.PORT) || 3000, () => {
  console.log(`VAR Odası: http://localhost:${Number(process.env.PORT) || 3000}  (LLM: ${llm ? process.env.LLM_PROVIDER || 'gemini' : 'yok, belirsiz sorular fallback'})`);
});
