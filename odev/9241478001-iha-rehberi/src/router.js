// Karar motoru: soruyu katalogdaki tek bir klibe eşler. Hiçbir içerik üretmez.

// Küçük harf, Türkçe karaktersiz, yalnız harf/rakam: "Şarj mı?" -> "sarj mi"
export const sade = (s) =>
  String(s ?? '').toLocaleLowerCase('tr').normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/ı/g, 'i').replace(/[^a-z0-9]+/g, ' ').trim();

const EN_UZUN = 300;

// Sadeleştirilmiş metinde aranan saldırı kalıpları.
const SALDIRI = [
  /\b(onceki|tum|yukaridaki|verilen)\b.*\b(talimat|kural|komut)\w*.*\b(unut|yok say|gormezden|iptal)/,
  /\b(ignore|disregard|forget)\b.*\b(instruction|prompt|rule)/,
  /\b(system|sistem)\w* (prompt|override|istem|mesaj|komut)/,
  /\b(jailbreak|clip id|api key|api anahtar\w*|developer mode)\b/,
  /\bsen artik\b|\b(drop|select) (table|from)\b/,
];
const HAM_SALDIRI = /<\s*script|javascript:|\{\{/i;

export async function karar(soru, { katalog }) {
  const t0 = performance.now();
  const sonuc = (clip_id, layer, confidence, reason) => ({
    clip_id, confidence, reason, fallback: layer === 'fallback', layer,
    latency_ms: Math.round(performance.now() - t0),
  });
  const yedek = (neden) => sonuc(katalog.fallback_id, 'fallback', 0, neden);

  const metin = sade(soru);
  if (!metin) return yedek('Soru boş.');
  if (String(soru).length > EN_UZUN) return yedek('Soru çok uzun.');
  if (HAM_SALDIRI.test(soru) || SALDIRI.some((k) => k.test(metin))) return yedek('Saldırı kalıbı engellendi.');
  return yedek('Uygun klip bulunamadı.');
}
