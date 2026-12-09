// Aşama 1'in anahtar kelime puanlayıcısı. catalog.json'daki "keywords" alanını kullanır (LLM'e gitmez).
//
// Puan: eşleşen her ifade için kelime sayısı kadar puan. Tek kelimelik ifade yalnızca tek bir klibe
// aitse (ör. "tekmelik", "baraj") güçlü sinyal sayılır ve +1 alır.
// Eşleşme: kelime başından (Türkçe ekler serbest: "penaltı" ~ "penaltıda"), 5+ harfli kelimelerde
// tek harflik yazım hatasına izin verilir ("ofsyat" ~ "ofsayt"). Rakamlar birebir; 3 harfe kadar kelimeler
// tek başınayken birebir, çok kelimeli ifadenin içindeyken ek alabilir ("geri pas" ~ "geri pası").
import { normalize } from './normalize.js';

export const KEYWORD_MIN_SCORE = 2;
export const KEYWORD_MIN_MARGIN = 1;

// Optimal String Alignment uzaklığı (Levenshtein + yan yana harf yer değiştirme).
function osa(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length];
}

// inPhrase: kelime çok kelimeli bir ifadenin parçası mı? O zaman komşu kelimeler bağlam sağlar ve
// kısa kelime de ek alabilir ("geri pas" ~ "geri pası"). Tek başına kısa kelime birebir kalır.
function tokenMatches(q, k, inPhrase) {
  if (q === k) return true;
  if (/\d/.test(k)) return false;
  if (k.length <= 3) return inPhrase && q.startsWith(k);
  if (q.startsWith(k)) return true;
  return k.length >= 5 && (osa(q.slice(0, k.length), k) <= 1 || osa(q, k) <= 1);
}

function phraseIn(qTokens, kTokens) {
  const inPhrase = kTokens.length > 1;
  for (let i = 0; i + kTokens.length <= qTokens.length; i++) {
    if (kTokens.every((k, j) => tokenMatches(qTokens[i + j], k, inPhrase))) return true;
  }
  return false;
}

// Katalog başına bir kez hazırlanan dizin.
const indexCache = new WeakMap();
function buildIndex(catalog) {
  const entries = catalog.clips.flatMap((clip) =>
    (clip.keywords ?? []).map((original) => ({ clipId: clip.clip_id, original, tokens: normalize(original).split(' ') })),
  );
  const owners = new Map(); // ifade -> bu ifadeyi kullanan klipler
  for (const e of entries) {
    e.key = e.tokens.join(' ');
    if (!owners.has(e.key)) owners.set(e.key, new Set());
    owners.get(e.key).add(e.clipId);
  }
  for (const e of entries) {
    const unique = owners.get(e.key).size === 1;
    e.weight = e.tokens.length + (e.tokens.length === 1 && unique ? 1 : 0);
  }
  return entries;
}

// Dönüş: puana göre sıralı adaylar [{ clipId, score, matched: [...] }]
export function scoreKeywords(normQuery, catalog) {
  if (!indexCache.has(catalog)) indexCache.set(catalog, buildIndex(catalog));
  const qTokens = normQuery.split(' ').filter(Boolean);
  const byClip = new Map();
  for (const e of indexCache.get(catalog)) {
    if (!phraseIn(qTokens, e.tokens)) continue;
    const cur = byClip.get(e.clipId) ?? { clipId: e.clipId, score: 0, matched: [] };
    cur.score += e.weight;
    cur.matched.push(e.original);
    byClip.set(e.clipId, cur);
  }
  return [...byClip.values()].sort((a, b) => b.score - a.score);
}

// Açık eşleşme mi? En iyi aday yeterli puanda ve ikinciden belirgin biçimde önde olmalı.
export function isClearWinner(ranked) {
  const [best, second] = ranked;
  return Boolean(best) && best.score >= KEYWORD_MIN_SCORE && best.score - (second?.score ?? 0) >= KEYWORD_MIN_MARGIN;
}
