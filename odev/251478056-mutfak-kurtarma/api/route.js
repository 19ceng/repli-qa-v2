// Vercel sunucu fonksiyonu: POST /api/route {query} → yönlendirici kararı (SPEC §3 sözleşmesi).
// Gemini anahtarı yalnızca burada, Vercel ortam değişkeninde (GEMINI_API_KEY) durur; tarayıcıya gönderilmez.
import { createRouter } from '../src/router.mjs';
import { createGeminiModel } from '../src/providers/gemini.mjs';
import catalog from '../catalog.json' with { type: 'json' };

const router = createRouter(catalog);
const model = createGeminiModel(); // anahtar yoksa null → yalnızca Aşama 1 + fallback

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST {query}' });
  const query = typeof req.body?.query === 'string' ? req.body.query : '';
  const decision = await router.route(query, { model });
  res.setHeader('cache-control', 'no-store');
  return res.status(200).json(decision);
}
