// Vercel fonksiyonu. POST {"soru": "..."} -> SPEC.md'deki karar sözleşmesi.
import { readFileSync } from 'node:fs';
import { karar } from '../src/router.js';
import { geminiSecici } from '../src/gemini.js';

const katalog = JSON.parse(readFileSync(new URL('../catalog.json', import.meta.url), 'utf8'));

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ hata: 'POST bekleniyor' });
  const secici = geminiSecici({
    anahtar: process.env.GEMINI_API_KEY,
    model: process.env.GEMINI_MODEL || undefined,
  });
  const soru = typeof req.body?.soru === 'string' ? req.body.soru : '';
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json(await karar(soru, { katalog, secici }));
}
