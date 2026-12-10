// Karar motoru: soruyu katalogdaki tek bir klibe eşler. Hiçbir içerik üretmez.

// Küçük harf, Türkçe karaktersiz, yalnız harf/rakam: "Şarj mı?" -> "sarj mi"
export const sade = (s) =>
  String(s ?? '').toLocaleLowerCase('tr').normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/ı/g, 'i').replace(/[^a-z0-9]+/g, ' ').trim();

export async function karar(soru, { katalog }) {
  const t0 = performance.now();
  const sonuc = (clip_id, layer, confidence, reason) => ({
    clip_id, confidence, reason, fallback: layer === 'fallback', layer,
    latency_ms: Math.round(performance.now() - t0),
  });
  const yedek = (neden) => sonuc(katalog.fallback_id, 'fallback', 0, neden);

  const metin = sade(soru);
  if (!metin) return yedek('Soru boş.');
  return yedek('Uygun klip bulunamadı.');
}
