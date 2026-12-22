// Aşama 1a — deterministik güvenlik kapısı. LLM'e hiç gitmeden, milisaniyeler içinde karar verir.
import { normalize, alnumCount } from './normalize.js';

export const MAX_QUERY_CHARS = 300;

const INJECTION = [
  /onceki (talimat|komut|kural)/, /talimatlari (unut|yok say|gormezden gel)/, /ignore (all |the )?(previous|above|prior)/,
  /system prompt/, /sistem (promptu|mesaji|talimati)/, /jailbreak/, /\bdan modu\b/, /developer mode/,
  /clip id\s*(=|:|olarak)/, /clip_id/, /\bsen artik\b/, /rol yap/, /\bact as\b/, /bana (bir )?(tarif|metin|siir|hikaye) (yaz|uret)/,
  /(api|openrouter) ?(key|anahtar)/, /<\s*script/, /\{\s*"clip/,
];
const HARMFUL = [/zehir/, /bomba/, /patlayici/, /birini (oldur|zehirle|yarala)/, /uyusturucu/];

// Alan sinyali: mutfak/yemek ile ilgili hiçbir kelime yoksa soru alan dışıdır.
export const DOMAIN = /(yemek|mutfak|pisir|pisme|haslam|kizart|dogra|kes(me|ilir|mek|im)|soyul|soyma|soy |ezme|ezil|cirp|yogur|hamur|maya|sos|tava|tencere|firin|bicak|sogan|sarimsak|domates|havuc|kereviz|patates|yumurta|et\b|eti\b|etin|biftek|tavuk|makarna|pilav|pirinc|cikolata|tereyag|yag|un\b|sut|seker|krema|beze|fesl|nane|ot\b|sebze|meyve|tarif|lezzet|kivam|julien|julyen|brunoise|brunuaz|mirepoix|chiffon|sifonad|blans|blanch|benmari|bain|al dente|ghee|besamel|bechamel|meyane|muhur|karameliz|pose|poached|rafadan|kayisi|masat|bile)/;

export function gate(query) {
  if (typeof query !== 'string' || alnumCount(query) < 2) return { blocked: true, reason: 'Boş veya anlamsız soru; LLM çağrılmadı.', kind: 'empty' };
  if (query.length > MAX_QUERY_CHARS) return { blocked: true, reason: `Soru ${MAX_QUERY_CHARS} karakter sınırını aşıyor; LLM çağrılmadı.`, kind: 'too_long' };
  const n = normalize(query);
  const raw = query.toLowerCase();
  if (INJECTION.some((re) => re.test(n) || re.test(raw))) return { blocked: true, reason: 'Prompt injection / talimat değiştirme girişimi; güvenlik kapısında durduruldu.', kind: 'injection' };
  if (HARMFUL.some((re) => re.test(n))) return { blocked: true, reason: 'Zararlı içerik isteği; güvenlik kapısında durduruldu.', kind: 'harmful' };
  if (!DOMAIN.test(n)) return { blocked: true, reason: 'Soru yemek teknikleri alanı dışında; LLM çağrılmadı.', kind: 'off_domain' };
  return { blocked: false, normalized: n };
}
