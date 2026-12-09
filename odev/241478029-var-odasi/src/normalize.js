// Türkçe metni karşılaştırılabilir hale getirir: küçük harf (tr), aksansız, yalnızca a-z0-9 ve tek boşluk.
// "Ofsayt'ı NEDİR?" -> "ofsayt i nedir", "kalecı" -> "kaleci"
export function normalize(text) {
  return String(text ?? '')
    .toLocaleLowerCase('tr')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/ı/g, 'i')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Kelime başından eşleşen ifade (Türkçe ekler serbest): "sistem prompt" ~ "sistem promptunu".
export function phraseRegex(phrase) {
  return new RegExp(`(?:^| )${escapeRe(normalize(phrase))}`);
}
