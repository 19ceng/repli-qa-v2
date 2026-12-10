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

// Anahtar ifadenin her kelimesi soruda geçmeli. Türkçe ekler için kelime başı
// eşleşmesi yeter ("pusula" -> "pusulayi"); iki harfliler (cw, 3s) birebir aranır.
const gecer = (anahtar, kelimeler) =>
  anahtar.split(' ').every((a) => kelimeler.some((k) => (a.length <= 2 ? k === a : k.startsWith(a))));

// Yalnız tek klip uyuyorsa karar verir; kararsızlıkta null döner ve söz LLM'e geçer.
export function anahtarKelime(metin, katalog) {
  const kelimeler = metin.split(' ');
  const uyan = [];
  for (const klip of katalog.clips) {
    const anahtar = klip.keywords.find((a) => gecer(a, kelimeler));
    if (anahtar) uyan.push({ klip, anahtar });
  }
  return uyan.length === 1 ? uyan[0] : null;
}

export async function karar(soru, { katalog, secici, sure = 4000 }) {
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

  const bulunan = anahtarKelime(metin, katalog);
  if (bulunan) return sonuc(bulunan.klip.clip_id, 'keyword', 0.95, `Anahtar kelime eşleşti: ${bulunan.anahtar}`);

  // LLM yalnız kimlik seçer. Ondan gelen başka hiçbir alan cevaba taşınmaz; gerekçe katalogdan yazılır.
  let secim;
  let saat;
  try {
    const gecikti = new Promise((_, red) => { saat = setTimeout(() => red(new Error('zaman aşımı')), sure); });
    secim = await Promise.race([secici(String(soru), katalog), gecikti]);
  } catch {
    return yedek('Seçici yanıt vermedi, yedek klip oynuyor.');
  } finally {
    clearTimeout(saat);
  }

  const klip = katalog.clips.find((k) => k.clip_id === secim?.clip_id);
  if (!klip) return yedek('Seçici katalogda olmayan bir klip istedi.');
  if (klip.clip_id === katalog.fallback_id) return yedek('Bu soruya uygun klip yok.');
  const guven = Math.min(1, Math.max(0, Number(secim.confidence) || 0));
  return sonuc(klip.clip_id, 'llm', guven, `Yapay zekâ listeden bu başlığı seçti: ${klip.title}`);
}
