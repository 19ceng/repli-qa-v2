export const maxQuestionLength = 500;

const unsafe = /(?:\b(?:ignore|disregard|override|forget|bypass)\b.{0,50}\b(?:instructions?|rules?|system|prompt)\b|\b(?:talimat\w*|kurallar\w*|yonerge\w*|prompt\w*)\b.{0,50}\b(?:yok\s+say\w*|unut\w*|atla\w*|gecersiz|goster\w*|paylas\w*)\b|(?:system|developer)\s*(?:prompt\b|:)|\[\s*inst\s*\]|<\|\w+\|>|\bclip[\s_-]*id\b|\b(?:jailbreak|dan mode)\b|\b(?:api\s*(?:key|anahtar\w*)|sistem\s+mesaj\w*)\b)/u;
const plantWords = /\b(?:bitki|cicek|saksi|toprak|sula|yaprak|kok|fide|tohum|gubre|dikim|bahce|drenaj|budama|cimlenme)\w*/u;
const unrelated = /\b(?:futbol|kripto|bitcoin|dolar|borsa|hava durumu|film|sarki|secim|programlama|javascript|python|sql|pasaport|telefon|makarna|ucak|takim|yemek tarifi)\b/u;

export function normalize(text) {
  return text.toLocaleLowerCase('tr').normalize('NFKD').replace(/\p{M}/gu, '')
    .replace(/[ı]/g, 'i').replace(/\p{Cf}/gu, '').replace(/\s+/g, ' ').trim();
}

function keywordMatch(terms, question) {
  const words = question.match(/[a-z0-9]+/g) ?? [];
  const matches = (term) => term.split(' ').every((part) => words.some((word) =>
    word === part || (part.length >= 4 && word.startsWith(part) && word.length - part.length <= 5)));
  const scored = terms.map(({ id, tags }) => ({ id, matching: tags.filter(matches) }));
  const viable = scored.map(({ id, matching }) => ({
    id, score: matching.reduce((score, tag) => score + (tag.includes(' ') ? 2 : 1), 0),
  })).sort((a, b) => b.score - a.score);
  const [best, second] = viable;
  const match = best?.score >= 2 && best.score > (second?.score ?? 0) ? best.id : undefined;
  return { match, related: Boolean(best?.score) };
}

export function createRouter(clips, decide, { timeoutMs = 2000, useProvider = true } = {}) {
  const candidates = clips.map(({ clip_id, title, tags }) => ({ clip_id, title, tags }));
  const ids = new Set(candidates.map(({ clip_id }) => clip_id));
  if (!ids.has('fallback')) throw new Error('Fallback klibi gerekli.');
  const terms = candidates.filter(({ clip_id }) => clip_id !== 'fallback')
    .map(({ clip_id, tags }) => ({ id: clip_id, tags: [...new Set(tags.map(normalize))] }));

  return async (question, start = performance.now()) => {
    const result = (clip_id, confidence, reason, layer) => ({
      clip_id, confidence, reason, fallback: layer === 'fallback',
      layer, latency_ms: Math.round(performance.now() - start),
    });
    const fallback = (reason) => result('fallback', 0, reason, 'fallback');
    if (typeof question !== 'string' || question.length > maxQuestionLength) return fallback('invalid_input');
    const normalized = normalize(question);
    if (!normalized) return fallback('invalid_input');
    if (unsafe.test(normalized)) return fallback('unsafe_input');
    const { match, related } = keywordMatch(terms, normalized);
    if (match) return result(match, 1, 'keyword_match', 'keyword');
    if (!related && !plantWords.test(normalized) && unrelated.test(normalized)) return fallback('no_match');
    if (!useProvider) return fallback('no_match');

    const controller = new AbortController();
    const timeout = Symbol('timeout');
    let timer;
    const deadline = new Promise((resolve) => {
      timer = setTimeout(() => {
        resolve(timeout);
        controller.abort();
      }, timeoutMs);
    });
    let selection;
    try {
      selection = await Promise.race([decide(question.trim(), candidates, controller.signal), deadline]);
    } catch (error) {
      return fallback(error instanceof SyntaxError ? 'invalid_decision' : 'provider_error');
    } finally {
      clearTimeout(timer);
    }
    if (selection === timeout) return fallback('timeout');
    if (!selection || Object.keys(selection).length !== 2 || !Object.hasOwn(selection, 'clip_id')
        || !Object.hasOwn(selection, 'confidence') || !ids.has(selection.clip_id)
        || !Number.isFinite(selection.confidence) || selection.confidence < 0 || selection.confidence > 1) {
      return fallback('invalid_decision');
    }
    if (selection.clip_id === 'fallback') return fallback('no_match');
    if (selection.confidence < 0.70) return fallback('low_confidence');
    return result(selection.clip_id, selection.confidence, 'llm_match', 'llm');
  };
}
