// Vercel sunucu fonksiyonu: POST /api/route {query} (ya da GET ?q=) → yönlendirici kararı (SPEC §3 sözleşmesi).
// Gemini anahtarı yalnızca burada, Vercel ortam değişkeninde (GEMINI_API_KEY) durur; tarayıcıya gönderilmez.
import { createRouter } from '../src/router.mjs';
import { createGeminiModel } from '../src/providers/gemini.mjs';
import catalog from '../catalog.json' with { type: 'json' };

const router = createRouter(catalog);
const model = createGeminiModel(); // anahtar yoksa null → yalnızca Aşama 1 + fallback

// GitHub Pages kopyası (elanurdogan.github.io) bu fonksiyonu tarayıcıdan çağırabilsin diye CORS izni.
const ALLOWED_ORIGINS = ['https://elanurdogan.github.io'];

export default async function handler(req, res) {
  const origin = req.headers.origin;
  if (ALLOWED_ORIGINS.includes(origin)) {
    res.setHeader('access-control-allow-origin', origin);
    res.setHeader('vary', 'origin');
    res.setHeader('access-control-allow-methods', 'POST, OPTIONS');
    res.setHeader('access-control-allow-headers', 'content-type');
  }
  if (req.method === 'OPTIONS') return res.status(204).end();
  // POST {query} (arayüz) ya da GET ?q=... (elle deneme). Başka yöntem yok.
  if (req.method !== 'POST' && req.method !== 'GET') return res.status(405).json({ error: 'POST {query} ya da GET ?q=' });
  const raw = req.method === 'GET' ? req.query?.q : req.body?.query;
  const query = typeof raw === 'string' ? raw : '';
  const decision = await router.route(query, { model });
  res.setHeader('cache-control', 'no-store');
  return res.status(200).json(decision);
}
