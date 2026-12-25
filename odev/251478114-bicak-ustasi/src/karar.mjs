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
// Tek başına konu belirtmeyen sözcükler. Yalnızca yanında ürün veya teknik adı varsa puan verirler:
// "kaç", "dilim" ve "top" mutfak dışında da geçer.
const GENEL = new Set(['ince', 'incecik', 'kalın', 'küçük', 'orta', 'iri', 'dilim', 'küp', 'kare', 'kaç', 'ölçü', 'oran', 'miktar', 'top', 'yuvarlak', 'kabuk', 'soyma', 'soyulur', 'bıçakla', 'bıçak', 'türleri', 'nedir', 'halka', 'süs', 'dekor', 'zeytin', 'balık', 'elma', 'çubuk', 'şerit', 'güvenlik', 'karışım', 'ezme', 'yaprak', 'fırın', 'salata', 'kaşık', 'turuncu', 'demet', 'çiçek', 'kör', 'yemeklik', 'parmak', 'keskin', 'bileme', 'şekilli', 'kıyma'].map(sade));
const kok = (e) => (/[kpt]$/.test(e) && e.length > 4 ? e.slice(0, -1) : e); // yaprak -> yaprağı
const uyar = (sozcukler, etiket) => { const k = kok(etiket); return sozcukler.some((s) => s.startsWith(k) && (k.length > 3 || s.length <= k.length + 3)); };

export function anahtarSec(soru, katalog) {
  const klipler = katalog.filter((k) => !k.fallback), sozcukler = sade(soru).split(' '), sayi = new Map();
  for (const k of klipler) for (const t of new Set(k.tags.map(sade))) sayi.set(t, (sayi.get(t) ?? 0) + 1);
  const puanli = klipler.map((k) => {
    const e = k.tags.filter((t) => uyar(sozcukler, sade(t)));
    const ozel = e.filter((t) => !GENEL.has(sade(t)));
    // Az klipte geçen etiket daha ayırt edicidir.
    return { k, e, puan: ozel.length ? e.reduce((t, x) => t + Math.log2(1 + klipler.length / sayi.get(sade(x))) * (GENEL.has(sade(x)) ? 0.6 : 1), 0) : 0 };
  }).sort((a, b) => b.puan - a.puan || a.k.clip_id.localeCompare(b.k.clip_id));
  const [ilk, iki] = puanli;
  if (ilk.puan < 4 || ilk.puan - iki.puan < 1) return null; // zayıf veya beraberlik: LLM karar versin
  return { clip_id: ilk.k.clip_id, confidence: Math.round(Math.min(0.99, ilk.puan / (ilk.puan + iki.puan + 1)) * 100) / 100, reason: `${ilk.e.join(' + ')} eşleşti` };
}

const EN_AZ_GUVEN = 0.5;
export async function kararVer(soru, { katalog, llm = null, sureMs = 2200 }) {
  const bas = performance.now();
  const sonuc = (clip_id, layer, confidence, reason) => ({ clip_id, confidence, reason: String(reason ?? '').slice(0, 120), fallback: clip_id === YEDEK, layer, latency_ms: Math.round(performance.now() - bas) });
  const yedek = (neden) => sonuc(YEDEK, 'fallback', 0, neden);
  const engel = onEleme(soru);
  if (engel) return yedek(engel);
  const a = anahtarSec(soru, katalog);
  if (a) return sonuc(a.clip_id, 'keyword', a.confidence, a.reason);
  if (!llm) return yedek('açık bir eşleşme yok, model kapalı');
  let c, sayac;
  try { c = await Promise.race([llm(String(soru)), new Promise((_, yok) => { sayac = setTimeout(() => yok(new Error('süre')), sureMs); })]); }
  catch { return yedek('model yanıt vermedi'); }
  finally { clearTimeout(sayac); }
  if (!katalog.some((k) => k.clip_id === c?.clip_id)) return yedek('model katalogda olmayan bir klip seçti');
  if (!(typeof c.confidence === 'number' && c.confidence >= EN_AZ_GUVEN && c.confidence <= 1)) return yedek('model emin değil');
  if (c.clip_id === YEDEK) return yedek(c.reason ?? 'katalogda karşılığı yok');
  return sonuc(c.clip_id, 'llm', c.confidence, c.reason);
}
