// Vercel serverless fonksiyonu: POST /api/route {query} → karar nesnesi.
// GEMINI_API_KEY yalnızca sunucu ortamında okunur; istemciye hiçbir zaman gitmez.
import { geminiSelector } from '../src/llm.js';
import { decide } from '../src/router.js';

let selector;
try {
  selector = geminiSelector();
} catch {
  selector = undefined; // anahtar yoksa karar motoru LLM aşamasında güvenli fallback verir
}

function readQuery(body) {
  let data = body;
  if (typeof data === 'string') {
    try { data = JSON.parse(data); } catch { data = {}; }
  }
  return typeof data?.query === 'string' ? data.query.slice(0, 1000) : '';
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    res.status(405).json({ error: 'Yalnızca POST' });
    return;
  }
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json(await decide(readQuery(req.body), { llm: selector }));
}
