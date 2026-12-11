// Vercel serverless function: POST /api/decide {"q": "..."} -> decision JSON (see SPEC.md).
// The API key lives only in Vercel env vars; the browser never sees it.
import { engineFromEnv } from '../src/config.js';

let built = null;

function readQuery(req) {
  if (req.method === 'GET') return typeof req.query?.q === 'string' ? req.query.q : '';
  let body = req.body;
  if (typeof body === 'string') {
    try { body = JSON.parse(body); } catch { return ''; }
  }
  return body && typeof body.q === 'string' ? body.q : '';
}

export default async function handler(req, res) {
  res.setHeader('cache-control', 'no-store');
  if (req.method !== 'GET' && req.method !== 'POST') {
    res.setHeader('allow', 'GET, POST');
    return res.status(405).json({ error: 'method not allowed' });
  }
  built ??= engineFromEnv();
  const decision = await built.engine.decide(readQuery(req));
  res.setHeader('x-llm', built.label);
  return res.status(200).json(decision);
}
