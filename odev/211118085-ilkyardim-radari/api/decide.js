// Vercel serverless fonksiyonu: POST /api/decide  {"q": "..."}  →  SPEC.md §3 sözleşmesi
// API anahtarı yalnızca burada (sunucuda) okunur; istemciye asla gönderilmez.
import { handleDecide } from '../src/handler.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'POST kullanın' });
  }
  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = {}; } }
  const out = await handleDecide(body ?? {});
  res.setHeader('Cache-Control', 'no-store');
  return res.status(200).json(out);
}
