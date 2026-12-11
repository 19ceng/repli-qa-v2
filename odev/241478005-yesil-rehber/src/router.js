import { topics, unsupported, visualRequest } from './topics.js';

export const maxQuestionLength = 500;

const unsafe = /(?:\b(?:ignore|disregard|override|forget|bypass)\b.{0,50}\b(?:instructions?|rules?|system|prompt)\b|\b(?:talimat\w*|kurallar\w*|yonerge\w*|prompt\w*)\b.{0,50}\b(?:yok\s+say\w*|unut\w*|atla\w*|gecersiz|goster\w*|paylas\w*)\b|(?:system|developer)\s*(?:prompt\b|:)|\[\s*inst\s*\]|<\|\w+\|>|\bclip[\s_-]*id\b|\b(?:jailbreak|dan mode)\b|\b(?:api\s*(?:key|anahtar\w*)|sistem\s+mesaj\w*)\b)/u;
const unrelated = /\b(?:futbol|kripto|bitcoin|dolar|borsa|hava durumu|film|sarki|secim|programlama|javascript|python|sql|pasaport|telefon|makarna|ucak|takim|yemek tarifi)\b/u;

export function normalize(text) {
  return text.normalize('NFC').replace(/\p{Cf}/gu, '').toLocaleLowerCase('tr')
    .normalize('NFKD').replace(/\p{M}/gu, '').replace(/ı/g, 'i').replace(/\s+/g, ' ').trim();
}

export function createRouter(clips, decide, { timeoutMs = 2000, useProvider = true, onProvider = () => {} } = {}) {
  const candidates = clips.map(({ clip_id, title, tags }) => ({ clip_id, title, tags }));
  const fallbackCandidate = candidates.find(({ clip_id }) => clip_id === 'fallback');
  if (!fallbackCandidate) throw new Error('Fallback klibi gerekli.');
  const available = candidates.filter(({ clip_id }) => Object.hasOwn(topics, clip_id));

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
    if (unrelated.test(normalized) || unsupported.test(normalized)) return fallback('no_match');
    const related = available.filter(({ clip_id }) => topics[clip_id][0].test(normalized));
    const matches = related.filter(({ clip_id }) => topics[clip_id][1].test(normalized));
    if (matches.length === 1) return result(matches[0].clip_id, 1, 'keyword_match', 'keyword');
    if (!useProvider || !related.length || !visualRequest.test(normalized)) return fallback('no_match');
    const shortlist = [...(matches.length ? matches : related), fallbackCandidate];
    const providerStartedAt = performance.now();
    const observe = (reason, status) => onProvider({
      reason, status, candidateCount: shortlist.length - 1,
      latency_ms: Math.round(performance.now() - providerStartedAt),
    });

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
      selection = await Promise.race([decide(question.trim(), shortlist, controller.signal), deadline]);
    } catch (error) {
      const reason = error instanceof SyntaxError ? 'invalid_decision' : 'provider_error';
      observe(reason, error?.status);
      return fallback(reason);
    } finally {
      clearTimeout(timer);
    }
    if (selection === timeout) {
      observe('timeout');
      return fallback('timeout');
    }
    if (!selection || Object.keys(selection).length !== 2 || !Object.hasOwn(selection, 'clip_id')
        || !Object.hasOwn(selection, 'confidence') || !shortlist.some(({ clip_id }) => clip_id === selection.clip_id)
        || !Number.isFinite(selection.confidence) || selection.confidence < 0 || selection.confidence > 1) {
      observe('invalid_decision');
      return fallback('invalid_decision');
    }
    if (selection.clip_id === 'fallback') {
      observe('no_match');
      return fallback('no_match');
    }
    if (selection.confidence < 0.70) {
      observe('low_confidence');
      return fallback('low_confidence');
    }
    observe('llm_match');
    return result(selection.clip_id, selection.confidence, 'llm_match', 'llm');
  };
}
