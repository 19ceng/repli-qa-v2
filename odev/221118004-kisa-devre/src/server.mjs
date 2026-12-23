// HTTP boundary: the browser only ever receives a decision (clip ids) and the catalog itself.
import { createServer } from 'node:http';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { route } from './router.mjs';

const MAX_BODY = 4096;

// Same policy is set in vercel.json for the deployed site.
export const SECURITY_HEADERS = {
  'content-security-policy': [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self'",
    "font-src 'self'",
    "img-src 'self' data:",
    "connect-src 'self'",
    'frame-src https://www.youtube-nocookie.com https://www.youtube.com',
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; '),
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'strict-origin-when-cross-origin',
};

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
};

function send(res, status, body, type = 'application/json; charset=utf-8', cache = 'no-store') {
  res.writeHead(status, { 'content-type': type, 'cache-control': cache, ...SECURITY_HEADERS });
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}

/**
 * Allowlist of static files, built once from publicDir. Request paths are only looked up in this map,
 * so "../" or encoded traversal can never reach a file outside it (e.g. .env or src/).
 */
export function staticFiles(publicDir) {
  const files = new Map();
  if (!publicDir) return files;
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      if (name.startsWith('.')) continue;
      const path = join(dir, name);
      if (statSync(path).isDirectory()) walk(path);
      else {
        const ext = name.slice(name.lastIndexOf('.'));
        if (TYPES[ext]) files.set(`/${relative(publicDir, path).split(sep).join('/')}`, { path, type: TYPES[ext] });
      }
    }
  };
  walk(publicDir);
  if (files.has('/index.html')) files.set('/', files.get('/index.html'));
  return files;
}

async function readJson(req) {
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY) throw new RangeError('body too large');
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
  } catch {
    return {};
  }
}

export async function handleRoute(body, { catalog, llm }) {
  const query = typeof body?.query === 'string' ? body.query : '';
  const d = await route(query, catalog, { llm });
  // Rebuild from the contract keys only, so nothing else can ever reach the client.
  return {
    clip_id: d.clip_id,
    next_clip_id: d.next_clip_id,
    confidence: d.confidence,
    reason: d.reason,
    fallback: d.fallback,
    layer: d.layer,
    latency_ms: d.latency_ms,
  };
}

export function createAppServer({ catalog, llm, publicDir }) {
  const catalogJson = JSON.stringify(catalog);
  const files = staticFiles(publicDir);
  return createServer(async (req, res) => {
    const { pathname } = new URL(req.url, 'http://localhost');
    try {
      if (pathname === '/api/route') {
        if (req.method !== 'POST') return send(res, 405, { error: 'POST only' });
        return send(res, 200, await handleRoute(await readJson(req), { catalog, llm }));
      }
      if (pathname === '/catalog.json' && req.method === 'GET') return send(res, 200, catalogJson);
      const file = files.get(pathname);
      if (file) {
        if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, { error: 'GET only' });
        const cache = file.type === 'font/woff2' ? 'public, max-age=31536000, immutable' : 'no-cache';
        return send(res, 200, readFileSync(file.path), file.type, cache);
      }
      return send(res, 404, { error: 'not found' });
    } catch (err) {
      if (err instanceof RangeError) return send(res, 413, { error: 'body too large' });
      return send(res, 500, { error: 'internal error' });
    }
  });
}
