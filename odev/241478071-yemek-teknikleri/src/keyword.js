// Anahtar kelime katmanı: etiket eşleştirme. Nadir etiketler (az klipte geçen) daha ağırdır (1/df).
import { normalize, tokenize, levenshtein } from './normalize.js';

export function wordMatches(token, word) {
  if (token === word) return true;
  if (word.length >= 4 && token.startsWith(word)) return true; // Türkçe ek: havuc -> havucu
  if (token.length >= 5 && word.length >= 5 && token[0] === word[0]) {
    const d = levenshtein(token, word); // yazım hatası / ğ-k yumuşaması: sarimsagi ~ sarimsak
    if (d <= 1 || (d <= 2 && Math.min(token.length, word.length) >= 8)) return true;
  }
  return false;
}

export function buildIndex(catalog) {
  const selectable = catalog.filter((c) => !c.is_fallback);
  const df = new Map();
  const entries = selectable.map((clip) => {
    const tags = [...new Set(clip.tags.map(normalize).filter(Boolean))];
    tags.forEach((t) => df.set(t, (df.get(t) || 0) + 1));
    return { clip, tags };
  });
  return {
    entries: entries.map(({ clip, tags }) => ({
      clip,
      tags: tags.map((t) => ({ text: t, words: t.split(' '), weight: 1 / df.get(t) })),
    })),
  };
}

/** @returns {{clip_id:string, score:number, matched:string[]}[]} skora göre azalan, eşitlikte katalog sırası */
export function rank(question, index) {
  const tokens = tokenize(question);
  const ranked = index.entries.map(({ clip, tags }) => {
    let score = 0;
    const matched = [];
    for (const tag of tags) {
      if (tag.words.every((w) => tokens.some((tok) => wordMatches(tok, w)))) {
        score += tag.weight;
        matched.push(tag.text);
      }
    }
    return { clip_id: clip.clip_id, score, matched };
  });
  return ranked.sort((a, b) => b.score - a.score);
}
