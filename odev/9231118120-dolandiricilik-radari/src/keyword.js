// Stage 1b: keyword layer. Each catalog tag is a rule; multi-word tags weigh more.
import { normalize } from './normalize.js';

export const ACCEPT_SCORE = 2; // minimum score to decide without the LLM
export const ACCEPT_MARGIN = 1; // top score must beat the runner-up by this much

const SHORT_TAG = 4; // tags this short must match a whole word ("sim" != "simdi")
const cache = new WeakMap();

function compile(clip) {
  if (cache.has(clip)) return cache.get(clip);
  const rules = clip.tags.map((tag) => {
    const t = normalize(tag);
    const tail = t.length <= SHORT_TAG ? '(?: |$)' : '';
    // Turkish is agglutinative: allow suffixes on longer tags ("kargo" -> "kargonuz").
    return { tag, weight: t.split(' ').length, re: new RegExp(`(?:^| )${t}${tail}`) };
  });
  cache.set(clip, rules);
  return rules;
}

/** Score every non-fallback clip for a normalized query, best first. */
export function scoreClips(normQuery, clips, fallbackId = 'FALLBACK_01') {
  return clips
    .filter((c) => c.clip_id !== fallbackId)
    .map((c) => {
      const hits = compile(c).filter((r) => r.re.test(normQuery));
      return { clip_id: c.clip_id, score: hits.reduce((s, r) => s + r.weight, 0), hits: hits.map((h) => h.tag) };
    })
    .sort((a, b) => b.score - a.score);
}

/** Confident keyword decision or null (hand over to the LLM). */
export function keywordDecision(query, clips, { strict = true } = {}) {
  const ranked = scoreClips(normalize(query), clips);
  const [top, second] = ranked;
  if (!top || top.score === 0) return null;
  if (strict && (top.score < ACCEPT_SCORE || top.score - (second?.score ?? 0) < ACCEPT_MARGIN)) return null;
  return {
    clip_id: top.clip_id,
    confidence: Math.min(0.95, 0.55 + 0.1 * top.score),
    reason: `Anahtar kelime: ${top.hits.slice(0, 4).join(' + ')}`,
  };
}
