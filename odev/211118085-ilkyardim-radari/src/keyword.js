// Aşama 1b: deterministik anahtar kelime eşleştirici (JEV System One "System 1").
// Her tag'in tüm kelimeleri, sorgudaki bir kelimenin BAŞINDA geçmelidir (prefix; sıra şart değil).
// Ağırlık = tag'deki kelime sayısı. Tek bir en yüksek skor varsa karar verilir.
import { tokens } from './normalize.js';

function tagHits(tagToks, qToks) {
  return tagToks.every((t) => qToks.some((w) => w.startsWith(t)));
}

export function keywordMatch(query, catalog) {
  const q = tokens(query);
  const scored = [];
  for (const clip of catalog) {
    if (clip.fallback) continue;
    let score = 0;
    const hits = [];
    for (const tag of clip.tags ?? []) {
      const tt = tokens(tag);
      if (tt.length && tagHits(tt, q)) { score += tt.length; hits.push(tag); }
    }
    if (score > 0) scored.push({ clip_id: clip.clip_id, score, hits });
  }
  scored.sort((a, b) => b.score - a.score);
  const [best = null, second = null] = scored;
  const decided = !!best && (!second || best.score > second.score);
  return {
    decided,
    best,
    candidates: scored.slice(0, 5),
    confidence: best ? Math.min(0.95, 0.5 + 0.15 * best.score) : 0,
  };
}
