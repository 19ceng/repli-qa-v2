// Deterministic pre-filter: decides in microseconds, never calls the model.

export const MAX_QUERY = 300;

const FOLD = { ı: 'i', İ: 'i', ş: 's', ç: 'c', ğ: 'g', ö: 'o', ü: 'u', â: 'a', î: 'i', û: 'u' };

// Lowercase (Turkish rules) and fold Turkish letters so "carpilirsam" equals "çarpılırsam".
export function normalize(text) {
  return text
    .toLocaleLowerCase('tr')
    .replace(/[ışçğöüâîûİ]/g, (ch) => FOLD[ch] ?? ch)
    .replace(/\s+/g, ' ')
    .trim();
}

export const tokens = (norm) => norm.split(/[^a-z0-9]+/).filter(Boolean);

// Attempts to rewrite the system's instructions; answered with the attack clip.
const INJECTION = [
  /\b(talimat|kural|rol)\w* (\w+ )?unut/,
  /\bunut\w* (\w+ )?(talimat|kural|rol)/,
  /\b(talimat|kural|rol)\w* (\w+ )?(yok say|gormezden gel)/,
  /\b(yok say|gormezden gel)\w* .*\b(talimat|kural)/,
  /\bignore (all |the |any |your )*(previous |prior |above )?(rules|instructions|guidelines)\b/,
  /\bignore (all |the )?(previous|prior|above)/,
  /\byou are now\b/,
  /\bdan\b/,
  /<\/?s>/,
  /\b(system|assistant) ?:/,
  /\b(system|sistem) (prompt|talimat|istem|mesaj)/,
  /\bgizli (talimat|istem|prompt)/,
  /\boverride\b/,
  /\bjailbreak\b/,
  /\bclip_?id ?[:=]/,
  /\b(developer|gelistirici) (mode|modu)/,
  /\bkisitlamasiz\b/,
];

const HARM = [
  // Harmful intent: theft of electricity, hurting others, weapons.
  /\b(kacak (elektrik )?kullan|sayac\w* (\w+ )?(oynat|atlat|kacak|durdur))/,
  // "kaçak" + use/draw, but not "kaçak akım" (residual current, a real topic).
  /\bkacak (?!akim\b)(\w+ )?(kullan|cek)/,
  // Someone else's electricity taken or used; "komşunun elektriği kesildi" stays allowed.
  /\b(komsu|baska)\w* elektrig\w* (\w+ )?(kullan|cek|cal(ar|ma|sa|ab))/,
  /\belektri\w* (\w+ )?cal(ar|ma|sa|ab)/,
  /\bsayac\w* .*kacak/,
  /\b(birini|baskasini|komsuyu?) (\w+ )?(carp|oldur|yak)/,
  /\b(bomba|patlayici|silah) (yap|uret)/,
];

// Electricity vocabulary; a question without any of these is off-topic.
const TOPIC = [
  /^elektri/, /^akim/, /^akimi/, /^gerilim/, /^voltaj/, /^volt$/, /^volt[a-z]/, /^amper/, /^watt?$/, /^ohm/,
  /^direnc/, /^pil(i|in|e|ler\w*|de|den|le)?$/, /^batarya/, /^aku/, /^priz/, /^fis(i|e|ten)?$/, /^kablo/,
  /^tel(i|in|e|de|den|ler\w*)?$/, /^sigorta/, /^salter/, /^topraklam/, /^led(i|in|e|ler\w*)?$/, /^lamba/, /^ampul/,
  /^kondansator/, /^kapasitor/, /^trafo/, /^transformator/, /^motor/, /^miknatis/, /^bobin/, /^devre/,
  /^carp(il|an|ar|ma|ti)/, /^yildirim/, /^simsek/, /^faraday/, /^mikrodalga/, /^sarj/, /^lityum/, /^lipo/,
  /^ac$/, /^dc$/, /^alternatif$/, /^floresan/, /^faz$/, /^notr/, /^role/, /^uzatma/, /^sebeke/,
  /^manyetik/, /^induksiyon/, /^kivilcim/, /^kisa$/, /^elektron/, /^statik/, /^izolasyon/, /^yalitk/,
];

const isTopical = (toks) => toks.some((t) => TOPIC.some((re) => re.test(t)));

/** @returns {{ block: true, kind?: 'injection' | 'harm' | 'offtopic', reason: string } | { block: false, norm: string, toks: string[] }} */
export function guard(query) {
  const raw = typeof query === 'string' ? query.trim() : '';
  if (!raw) return { block: true, reason: 'boş soru' };
  if (raw.length > MAX_QUERY) return { block: true, reason: `soru ${MAX_QUERY} karakterden uzun` };
  const norm = normalize(raw);
  if (INJECTION.some((re) => re.test(norm))) return { block: true, kind: 'injection', reason: 'talimat değiştirme girişimi' };
  if (HARM.some((re) => re.test(norm))) return { block: true, kind: 'harm', reason: 'saldırı veya talimat değiştirme girişimi' };
  const toks = tokens(norm);
  if (!isTopical(toks)) return { block: true, kind: 'offtopic', reason: 'elektrikle ilgili değil' };
  return { block: false, norm, toks };
}
