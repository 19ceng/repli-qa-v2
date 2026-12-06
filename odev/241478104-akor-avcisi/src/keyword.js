// Aşama 1b: deterministik anahtar kelime katmanı. Girdi normalize edilmiş olmalı.
// Dönüş: { clip_id, reason } | { unsupported: string } | null (karar LLM'e kalır)
import { contentClips } from './catalog.js';

// Kavram kuralları: sıra önemlidir (ilk eşleşen kazanır) ve akor ayrıştırmasından ÖNCE çalışır,
// böylece "F akoru zor" sorusu F akoruna değil kolay F klibine gider.
const CONCEPTS = [
  ['AKOR_AKORT_FARKI', /\bakor(lar)?\b.*\bakor[dt]|\bakor[dt]\w*\b.*\bakor(lar)?\b|\bfark/],
  ['AKORT_YAPMA', /\bakor[dt]|\btuner\b|\btune\b|\bburgu|\bdetone|\bses(i)? (bozuk|kotu|yanlis)/],
  ['KOLAY_F', /\b(kolay|basit|bar+esiz|mini) f\b|\bf\b.*\b(zor|basamiyorum|basamadim|olmuyor|cikmiyor)/],
  ['BARE_MANTIGI', /\bbar+e/],
  ['DIYAGRAM_CARPI', /\bcarpi|\bx (isareti|var|ne)|\bcalinmayan tel|\bvizilti|\bcizirti|\bboguk/],
  ['DIYAGRAM_OKUMA', /\bdiyagram|\bsema(si|lari)?\b|\btablo(su|lari)?\b|\bnasil okunur/],
  ['AKOR_GECIS', /\bgecis|\bgecemiyorum|\byavas|\bhizlan/],
  ['AKOR_NEDIR', /\bakor (nedir|ne demek|ne ise yarar)|\bakor ne\b/],
];

const SOLFEGE = { do: 'C', re: 'D', mi: 'E', fa: 'F', sol: 'G', la: 'A', si: 'B' };
const MINOR = /^(minor|minör|min)$/;
const MAJOR = /^(major|majör|maj)$/;
const CHORD_IDS = new Map(contentClips.filter((c) => c.chord).map((c) => [c.chord, c.clip_id]));

// Katalogda olmayan akor türleri: 7'li, sus, dim, aug, diyez/bemol...
const UNSUPPORTED = /\b[a-g](#|b|m)?(7|maj7|m7|6|9|add9|sus2|sus4|dim|aug)\b|\b[a-g]#|\b(diyez|bemol)\b|\b(do|re|mi|fa|sol|la|si) (diyez|bemol)\b/;

function parseChords(q) {
  const tokens = q.replace(/[?!.,;:()]/g, ' ').split(' ').filter(Boolean);
  const found = new Set();
  const hasContext = /\bakor|\bbas|\bcal|\bgoster|\bnasil/.test(q) || tokens.length <= 2;
  tokens.forEach((tok, i) => {
    const next = tokens[i + 1] || '';
    if (SOLFEGE[tok]) {
      if (MINOR.test(next)) found.add(`${SOLFEGE[tok]}m`);
      else if (MAJOR.test(next) || next.startsWith('akor')) found.add(SOLFEGE[tok]);
      return;
    }
    const m = tok.match(/^([a-g])(m)?$/);
    if (m && hasContext) found.add(m[1].toUpperCase() + (m[2] || ''));
  });
  return [...found];
}

export function keywordMatch(q) {
  for (const [clipId, re] of CONCEPTS) {
    const m = q.match(re);
    if (m) return { clip_id: clipId, reason: `anahtar kelime eşleşti: '${m[0].trim().slice(0, 60)}'` };
  }

  const bad = q.match(UNSUPPORTED);
  if (bad) return { unsupported: bad[0] };

  const chords = parseChords(q);
  if (chords.length === 1) {
    const id = CHORD_IDS.get(chords[0]);
    if (id) return { clip_id: id, reason: `akor adı '${chords[0]}' eşleşti` };
    return { unsupported: chords[0] };
  }
  return null; // hiç ya da birden çok akor: karar LLM'e kalır
}
