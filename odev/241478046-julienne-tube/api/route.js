// Vercel serverless fonksiyonu: POST /api/route {q, router?}  ·  GET /api/route?q=...&router=...
// API anahtarları yalnızca sunucu ortam değişkenlerinde durur; istemciye asla gönderilmez.
import { readFileSync } from 'node:fs';
import { createHandler } from '../src/api.js';
import { selectorFromEnv, timeoutFromEnv } from '../src/config.js';

// fs + import.meta.url: Vercel'in dosya izleyicisi (nft) catalog.json'ı fonksiyon paketine dahil eder
const catalog = JSON.parse(readFileSync(new URL('../catalog.json', import.meta.url), 'utf8'));
const ROUTERS = ['gemini', 'openrouter', 'keyword'];
const DEFAULT = ROUTERS.includes(process.env.ROUTER) ? process.env.ROUTER : 'gemini';

const handlers = Object.fromEntries(ROUTERS.map((name) => [name, createHandler({
  catalog, selector: selectorFromEnv(process.env, name), timeoutMs: timeoutFromEnv(), routerName: name,
})]));

export default function handler(req, res) {
  const wanted = (req.query?.router || (typeof req.body === 'object' && req.body?.router) || DEFAULT);
  return handlers[ROUTERS.includes(wanted) ? wanted : DEFAULT](req, res);
}
