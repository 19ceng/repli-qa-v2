#!/usr/bin/env node
// Local server without the Vercel CLI: `npm start` -> http://localhost:3000
// Serves the static files and runs the same api/decide.js handler as Vercel.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize as normPath } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadDotEnv } from '../src/config.js';

loadDotEnv();
const { default: handler } = await import('../api/decide.js');
const ROOT = fileURLToPath(new URL('..', import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };
const PUBLIC = new Set(['/index.html', '/app.js', '/style.css', '/catalog.json']);

createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  if (url.pathname === '/api/decide') {
    let raw = '';
    for await (const chunk of req) raw += chunk;
    const vreq = { method: req.method, body: raw, query: Object.fromEntries(url.searchParams) };
    const vres = {
      setHeader: (k, v) => res.setHeader(k, v),
      status(c) { res.statusCode = c; return this; },
      json(b) { res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(b)); },
    };
    return handler(vreq, vres);
  }
  const path = url.pathname === '/' ? '/index.html' : normPath(url.pathname);
  if (!PUBLIC.has(path)) { res.statusCode = 404; return res.end('not found'); }
  res.setHeader('content-type', TYPES[extname(path)] || 'application/octet-stream');
  res.end(await readFile(join(ROOT, path)));
}).listen(PORT, () => console.log(`Dolandırıcılık Radarı: http://localhost:${PORT}`));
