// Vercel fonksiyonu. Anahtar yalnızca burada, sunucu ortam değişkenindedir.
import { readFile } from 'node:fs/promises';
import { kararVer } from '../src/karar.mjs';
import { ortamdanLlm } from '../src/llm.mjs';
const katalog = JSON.parse(await readFile(new URL('../catalog.json', import.meta.url))).clips;
export default async function sec(istek, yanit) {
  if (istek.method !== 'POST') return yanit.status(405).json({ hata: 'POST gerekli' });
  const soru = typeof istek.body?.soru === 'string' ? istek.body.soru.slice(0, 400) : '';
  yanit.status(200).json(await kararVer(soru, { katalog, llm: ortamdanLlm(process.env, katalog) }));
}
