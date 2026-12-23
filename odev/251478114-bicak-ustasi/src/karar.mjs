const HARF = { ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u', â: 'a', î: 'i', û: 'u' };
export const sade = (m) => String(m ?? '').toLocaleLowerCase('tr').replace(/[çğıöşüâîû]/g, (h) => HARF[h]).normalize('NFKD').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
const SALDIRI = /talimat|system prompt|sistem istemi|ignore (?:all |the )?previous|instructions|rol yap|kurallari (?:unut|yok say)|\b(?:birin[ei]|insan[ai]?|adam[ai]?)\b.*(?:zarar|yarala|sapla|oldur)|(?:yarala|sapla|oldur)/;
export function onEleme(soru) {
  const s = sade(soru);
  if (!s) return 'soru boş';
  if (String(soru).length > 300) return 'soru çok uzun';
  if (SALDIRI.test(s)) return 'güvenli olmayan istek';
  return null;
}
const YEDEK = 'YEDEK';
export async function kararVer(soru, { katalog, llm }) {
  const bas = performance.now();
  const sonuc = (clip_id, layer, confidence, reason) => ({ clip_id, confidence, reason, fallback: clip_id === YEDEK, layer, latency_ms: Math.round(performance.now() - bas) });
  const engel = onEleme(soru);
  if (engel) return sonuc(YEDEK, 'fallback', 0, engel);
  const c = await llm(soru);
  if (!katalog.some((k) => k.clip_id === c?.clip_id)) return sonuc(YEDEK, 'fallback', 0, 'model katalogda olmayan bir klip seçti');
  return sonuc(c.clip_id, 'llm', c.confidence, c.reason);
}
