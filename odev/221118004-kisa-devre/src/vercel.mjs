// Vercel function handlers (Web Request → Response). Same router, contract and headers as the
// local server; the model client is created on the server, so the key never reaches the browser.
import { handleRoute, SECURITY_HEADERS } from './server.mjs';

const MAX_BODY = 4096;

function json(status, body, extra = {}) {
  return new Response(typeof body === 'string' ? body : JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...SECURITY_HEADERS, ...extra },
  });
}

async function readJson(request) {
  const text = await request.text();
  if (Buffer.byteLength(text) > MAX_BODY) throw new RangeError('body too large');
  try {
    return JSON.parse(text || '{}');
  } catch {
    return {};
  }
}

/** POST /api/route */
export function createRouteHandler({ catalog, llm, log = console.error }) {
  // The router turns a model error into the fallback clip; the function log keeps the reason.
  const logged =
    llm &&
    (async (input) => {
      try {
        return await llm(input);
      } catch (err) {
        log(`[model] ${err?.name ?? 'Error'}: ${err?.message ?? err}`);
        throw err;
      }
    });
  return async (request) => {
    if (request.method !== 'POST') return json(405, { error: 'POST only' }, { allow: 'POST' });
    try {
      return json(200, await handleRoute(await readJson(request), { catalog, llm: logged }));
    } catch (err) {
      if (err instanceof RangeError) return json(413, { error: 'body too large' });
      return json(500, { error: 'internal error' });
    }
  };
}

/** GET /catalog.json (rewritten to the catalog function) */
export function createCatalogHandler({ catalog }) {
  const body = JSON.stringify(catalog);
  return async (request) => {
    if (request.method !== 'GET' && request.method !== 'HEAD') return json(405, { error: 'GET only' }, { allow: 'GET, HEAD' });
    return json(200, body, { 'cache-control': 'public, max-age=0, must-revalidate' });
  };
}
