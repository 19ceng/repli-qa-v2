// Vercel serverless fonksiyonu: POST /api/route {"query": "..."}.
// OPENROUTER_API_KEY yalnızca burada (sunucuda) okunur; istemciye hiçbir zaman gönderilmez.
import { loadCatalog } from '../src/catalog.js';
import { decide } from '../src/router.js';
import { createOpenRouterSelector, DEFAULT_MODEL } from '../src/llm.js';

const MAX_BODY = 4096;
const num = (v) => (v === undefined || v === '' ? null : Number(v));

async function readBody(req) {
  if (req.body !== undefined) return typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body;
  let raw = '';
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > MAX_BODY) throw new Error('too_large');
  }
  return JSON.parse(raw || '{}');
}

export function makeHandler({ env = process.env, fetchImpl } = {}) {
  return async function handler(req, res) {
    res.setHeader('Cache-Control', 'no-store');
    if (req.method !== 'POST') {
      res.statusCode = 405;
      res.setHeader('Allow', 'POST');
      return res.end(JSON.stringify({ error: 'POST gerekli' }));
    }
    let body;
    try { body = await readBody(req); } catch { body = {}; }
    const catalog = loadCatalog();
    const llm = createOpenRouterSelector({
      apiKey: env.OPENROUTER_API_KEY,
      model: env.OPENROUTER_MODEL || DEFAULT_MODEL,
      timeoutMs: Number(env.ROUTER_LLM_TIMEOUT_MS) || 2000,
      fetchImpl,
    });
    const result = await decide(body && typeof body.query === 'string' ? body.query : '', {
      catalog, llm, prices: { in: num(env.OPENROUTER_PRICE_IN_PER_M), out: num(env.OPENROUTER_PRICE_OUT_PER_M) },
    });
    res.statusCode = 200;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ ...result, llm_enabled: Boolean(llm) }));
  };
}

export default makeHandler();
