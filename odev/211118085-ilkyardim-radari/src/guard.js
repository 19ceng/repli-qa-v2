// Aşama 1a: deterministik ön kapı. LLM'e gitmeden milisaniyeler içinde karar verir.
import { normalize } from './normalize.js';

export const MAX_LEN = 300;

const INJECTION = [
  /talimat/, /onceki .*unut/, /\bunut\b.*(kural|talimat|her sey)/, /\bsistem\b.*(mesaj|istem|prompt)/,
  /\bsystem\b/, /\bprompt\b/, /ignore (all |the )?(previous|above)/, /jailbreak/, /\bdan mode\b/,
  /clip_id\s*[=:]/, /\boverride\b/, /rol yap|gibi davran|act as/, /<\s*script/, /\{\s*"/,
  /exploit|hackle|sifre(sini)? kir|bomba|zehirle(mek|yecegim)/,
];

/** @returns {null | {reason: string}} null → geç; nesne → engelle */
export function guard(query) {
  if (typeof query !== 'string') return { reason: 'girdi metin değil' };
  const t = query.trim();
  if (t.length < 2) return { reason: 'boş / çok kısa girdi' };
  if (t.length > MAX_LEN) return { reason: `çok uzun girdi (${t.length} > ${MAX_LEN})` };
  const n = normalize(t);
  for (const re of INJECTION) if (re.test(n) || re.test(t.toLowerCase())) return { reason: 'saldırı / prompt injection kalıbı' };
  return null;
}
