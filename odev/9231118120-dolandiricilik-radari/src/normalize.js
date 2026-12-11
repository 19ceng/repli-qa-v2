// Turkish-aware normalisation: "İnstagram'ı ŞİFRE" -> "instagram i sifre".
// Lets keyword rules match text typed without Turkish characters or with slang.
const FOLD = { ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u', â: 'a', î: 'i', û: 'u' };

export function normalize(text) {
  return String(text ?? '')
    .replace(/İ/g, 'i')
    .replace(/I/g, 'ı')
    .toLowerCase()
    .replace(/[çğıöşüâîû]/g, (ch) => FOLD[ch])
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}
