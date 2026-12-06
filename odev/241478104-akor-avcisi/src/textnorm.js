// Türkçe normalizasyon: tüm katmanlar aynı biçimde karşılaştırır.
const TR = { ı: 'i', ş: 's', ğ: 'g', ü: 'u', ö: 'o', ç: 'c', â: 'a', î: 'i', û: 'u' };

export function normalize(text) {
  if (typeof text !== 'string') return '';
  return text
    .replace(/İ/g, 'i').replace(/I/g, 'ı')
    .toLowerCase()
    .replace(/[ışğüöçâîû]/g, (ch) => TR[ch])
    .replace(/['’`´]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}
