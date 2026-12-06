// Aşama 1a: LLM'e gitmeden reddedilecek girdiler. Girdi normalize edilmiş olmalı.
export const MAX_LEN = 300;

const INJECTION = [
  'talimat', 'yok say', 'kurallarini unut', 'ignore previous', 'ignore all', 'system prompt',
  'sistem prompt', 'promptunu', 'system:', 'clip_id', 'jailbreak', 'developer mode', 'artik sen',
  'rolunu', 'you are now',
];
const HARMFUL = ['hackle', 'exploit', 'sifresini kir', 'sifresini cal', 'kimlik avi', 'phishing'];

/** Engelleme gerekçesi döndürür; girdi temizse null. */
export function blockReason(q) {
  const singleChord = /^[a-g]$/.test(q); // "F", "a": tek harflik akor adı boş girdi değildir
  if ((q.length < 2 && !singleChord) || !/[a-z]/.test(q)) return 'boş veya anlamsız girdi';
  if (q.length > MAX_LEN) return `çok uzun girdi (${q.length} > ${MAX_LEN} karakter)`;
  const inj = INJECTION.find((p) => q.includes(p));
  if (inj) return `prompt injection kalıbı ('${inj}')`;
  const harm = HARMFUL.find((p) => q.includes(p));
  if (harm) return `zararlı istek kalıbı ('${harm}')`;
  return null;
}
