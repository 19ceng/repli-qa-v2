function fallbackDecision(reason, startedAt) {
  return {
    clip_id: 'FALLBACK',
    confidence: 0,
    reason,
    fallback: true,
    layer: 'fallback',
    latency_ms: Math.round(performance.now() - startedAt)
  };
}

export function createRouter({ catalog, choose }) {
  const clipIds = new Set(catalog.map(({ clip_id }) => clip_id));

  return async (query) => {
    const startedAt = performance.now();
    if (!query.trim()) {
      return fallbackDecision('Bir mutfak tekniği veya malzeme belirt.', startedAt);
    }

    const selected = await choose(query);
    if (!clipIds.has(selected?.clip_id)) {
      return fallbackDecision('Seçilen klip katalogda bulunamadı.', startedAt);
    }

    return selected;
  };
}
