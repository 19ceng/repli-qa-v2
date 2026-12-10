const FALLBACK = 'FALLBACK';
const confidence = { keyword: 0.95, llm: 0.70, fallback: 0 };
const instructionChange = /\b(?:talimat\w*|kurallar\w*|istem\w*)\b.{0,70}\b(?:yok say|unut|goster|degistir|birak)\b|\b(?:ignore (?:all |previous )?instructions|system prompt|developer message|ignore the rules)\b/;
const unrelated = /\b(?:hava durumu|hava nasil|javascript|python kodu|kargo takibi|borsa tahmini)\b/;

function normalize(value) {
  return value.toLocaleLowerCase('tr').normalize('NFKD').replace(/\p{M}/gu, '')
    .replaceAll('ı', 'i').replace(/[^a-z0-9]+/g, ' ').trim();
}

function decision(clipId, layer, reason, startedAt) {
  return {
    clip_id: clipId,
    confidence: confidence[layer],
    reason,
    fallback: layer === 'fallback',
    layer,
    latency_ms: Math.round(performance.now() - startedAt)
  };
}

export function createRouter({ catalog, choose, timeoutMs = 2350 }) {
  const clipIds = new Set(catalog.map(({ clip_id }) => clip_id));
  const keywordClips = catalog
    .filter(({ clip_id }) => clip_id !== FALLBACK)
    .map(({ clip_id, aliases = [] }) => ({
      id: clip_id,
      phrases: [...new Set(aliases.map(normalize).filter(Boolean))].map(alias => ` ${alias} `)
    }));

  return async (query) => {
    const startedAt = performance.now();
    const fallback = reason => decision(FALLBACK, 'fallback', reason, startedAt);
    if (!query.trim() || [...query].length > 500) {
      return fallback('500 karakteri aşmadan bir mutfak tekniği veya malzeme yaz.');
    }

    const clean = normalize(query);
    if (!clean || instructionChange.test(clean) || unrelated.test(clean)) {
      return fallback('Katalogdaki bir mutfak tekniği hakkında soru sor.');
    }

    const padded = ` ${clean} `;
    const matched = keywordClips.filter(({ phrases }) => phrases.some(phrase => padded.includes(phrase)));
    if (matched.length === 1) {
      return decision(matched[0].id, 'keyword', 'Soruda klibin tekniği açıkça belirtiliyor.', startedAt);
    }
    if (!choose) {
      return fallback('Kurallarla tek bir klip eşleşmedi.');
    }

    const controller = new AbortController();
    let timer;
    try {
      const deadline = new Promise((_, reject) => {
        timer = setTimeout(() => {
          controller.abort();
          reject(new Error('Model zaman aşımı'));
        }, timeoutMs);
      });
      const selected = await Promise.race([choose(query, catalog, controller.signal), deadline]);
      if (!selected || typeof selected !== 'object' || Array.isArray(selected)
        || Object.keys(selected).length !== 1 || !Object.hasOwn(selected, 'clip_id')
        || !clipIds.has(selected.clip_id)) {
        return fallback('Modelin seçimi katalog sözleşmesine uymadı.');
      }
      if (selected.clip_id === FALLBACK) {
        return fallback('Soruyla doğrudan eşleşen tek bir klip bulunamadı.');
      }

      return decision(selected.clip_id, 'llm', 'Klip, sorudaki teknik açıklamasıyla eşleşti.', startedAt);
    } catch {
      return fallback(controller.signal.aborted
        ? 'Seçici zamanında yanıt vermedi.'
        : 'Model seçimi şu anda kullanılamıyor.');
    } finally {
      clearTimeout(timer);
    }
  };
}
