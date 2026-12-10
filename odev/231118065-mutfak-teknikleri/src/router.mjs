export function createRouter({ choose }) {
  return async (query) => {
    const startedAt = performance.now();
    if (!query.trim()) {
      return {
        clip_id: 'FALLBACK',
        confidence: 0,
        reason: 'Bir mutfak tekniği veya malzeme belirt.',
        fallback: true,
        layer: 'fallback',
        latency_ms: Math.round(performance.now() - startedAt)
      };
    }

    return choose(query);
  };
}
