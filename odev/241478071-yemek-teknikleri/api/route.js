// Vercel serverless fonksiyonu: POST /api/route {"q": "..."}
import { answer } from '../src/service.js';

export default async function handler(req, res) {
  const q = req.method === 'POST' ? req.body?.q : req.query?.q;
  try {
    const out = await answer(typeof q === 'string' ? q : '');
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json(out);
  } catch {
    res.status(500).json({ error: 'internal' }); // istemci tarafında yedek klip gösterilir
  }
}
