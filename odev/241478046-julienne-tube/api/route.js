// Vercel serverless fonksiyonu: POST /api/route {q, router?}  ·  GET /api/route?q=...&router=...
// API anahtarları yalnızca sunucu ortam değişkenlerinde durur; istemciye asla gönderilmez.
import { createRequire } from 'node:module';
import { createHandler } from '../src/api.js';
import { selectorFromEnv, timeoutFromEnv } from '../src/config.js';

const catalog = createRequire(import.meta.url)('../catalog.json');
const ROUTERS = ['gemini', 'openrouter', 'keyword'];
const DEFAULT = ROUTERS.includes(process.env.ROUTER) ? process.env.ROUTER : 'gemini';

const handlers = Object.fromEntries(ROUTERS.map((name) => [name, createHandler({
  catalog, selector: selectorFromEnv(process.env, name), timeoutMs: timeoutFromEnv(), routerName: name,
})]));

export default function handler(req, res) {
  const wanted = (req.query?.router || (typeof req.body === 'object' && req.body?.router) || DEFAULT);
  return handlers[ROUTERS.includes(wanted) ? wanted : DEFAULT](req, res);
}
