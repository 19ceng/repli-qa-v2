// Türkçe karakter katlama + küçük harf + noktalama temizliği.
// "Çırpma", "cirpma", "ÇIRPMA" → "cirpma". Aynı niyetin farklı yazımları aynı metne iner.
const FOLD = { ç: 'c', ğ: 'g', ı: 'i', i̇: 'i', ö: 'o', ş: 's', ü: 'u', â: 'a', î: 'i', û: 'u', é: 'e', è: 'e' };

export function normalize(text) {
  if (typeof text !== 'string') return '';
  return text
    .replace(/İ/g, 'i').replace(/I/g, 'ı')
    .toLocaleLowerCase('tr-TR')
    .replace(/i̇/g, 'i')
    .replace(/[çğıöşüâîûéè]/g, (ch) => FOLD[ch] || ch)
    .normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function alnumCount(text) {
  return (normalize(text).match(/[a-z0-9]/g) || []).length;
}
