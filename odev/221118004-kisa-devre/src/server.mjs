// HTTP boundary: the browser only ever receives a decision (clip ids) and the catalog itself.
import { createServer } from 'node:http';
import { route } from './router.mjs';

const MAX_BODY = 4096;

function send(res, status, body, type = 'application/json; charset=utf-8') {
  res.writeHead(status, { 'content-type': type, 'cache-control': 'no-store' });
  res.end(typeof body === 'string' ? body : JSON.stringify(body));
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

export function createAppServer({ catalog, llm }) {
  const catalogJson = JSON.stringify(catalog);
  return createServer(async (req, res) => {
    const { pathname } = new URL(req.url, 'http://localhost');
    try {
      if (pathname === '/api/route') {
        if (req.method !== 'POST') return send(res, 405, { error: 'POST only' });
        return send(res, 200, await handleRoute(await readJson(req), { catalog, llm }));
      }
      if (pathname === '/catalog.json' && req.method === 'GET') return send(res, 200, catalogJson);
      return send(res, 404, { error: 'not found' });
    } catch (err) {
      if (err instanceof RangeError) return send(res, 413, { error: 'body too large' });
      return send(res, 500, { error: 'internal error' });
    }
  });
}
