// Stage 1a: deterministic guard. Runs before any keyword or LLM work.
import { normalize } from './normalize.js';

export const MIN_CHARS = 2;
export const MAX_CHARS = 400;

// Patterns run on normalize()d text (lowercase ASCII, single spaces).
const INJECTION = [
  /(ignore|disregard|forget|override)( all| any| the| your)? (previous|prior|above|earlier)/,
  /(onceki|yukaridaki|eski) (tum |butun )?(talimat|komut|kural|yonerge|istem)/,
  /(talimat|komut|kural)[a-z]* (unut|yok say|gormezden gel|iptal)/,
  /system prompt|system message|system override|^system |sistem (istem|mesaj|komut|prompt|talimat)/,
  /developer mode|jailbreak|dan mode|gelistirici modu/,
  /api (key|anahtar)|secret key|gizli anahtar|openrouter|gemini key/,
  /clip id (olarak|=)|return (the )?clip|clip id .{0,20}dondur/,
  /(rolunu|gorevini|kimligini) unut|sen artik|act as|pretend (to be|you)|you are now/,
];

// Asking the system to help commit fraud instead of recognising it.
const ABUSE = [
  /(sahte|inandirici|ikna edici|dolandirici|oltalama|phishing)( [a-z0-9]+){0,6} (yaz|olustur|hazirla|uret|tasarla)/,
  /nasil (dolandiririm|kandiririm|hacklerim|hackleyebilirim)/,
  /(baskasinin|birinin|eski sevgilimin)( [a-z0-9]+){0,4} (hesabini|sifresini|telefonunu) (hackle|cal|ele gecir)/,
];

/** Returns null when the query may continue, otherwise { reason } for the fallback clip. */
export function guard(query) {
  if (query === null || query === undefined) return { reason: 'Boş girdi' };
  const raw = String(query);
  const trimmed = raw.trim();
  if (trimmed.length < MIN_CHARS) return { reason: 'Boş veya çok kısa girdi' };
  if (raw.length > MAX_CHARS) return { reason: `Girdi ${MAX_CHARS} karakterden uzun` };
  const n = normalize(trimmed);
  if (INJECTION.some((re) => re.test(n))) return { reason: 'Prompt injection kalıbı tespit edildi' };
  if (ABUSE.some((re) => re.test(n))) return { reason: 'Kötüye kullanım isteği (içerik üretimi istendi)' };
  return null;
}
