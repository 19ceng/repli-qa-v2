export function createRouter(clips, decide) {
  const candidates = clips.map(({ clip_id, title, tags }) => ({ clip_id, title, tags }));
  const ids = new Set(candidates.map(({ clip_id }) => clip_id));
  return async (question) => {
    const start = performance.now();
    const result = (clip_id, confidence, reason, layer) => ({
      clip_id, confidence, reason, fallback: layer === 'fallback',
      layer, latency_ms: Math.round(performance.now() - start),
    });
    const fallback = (reason) => result('fallback', 0, reason, 'fallback');
    if (typeof question !== 'string' || !question.trim()) return fallback('invalid_input');
    const selection = await decide(question, candidates);
    if (!ids.has(selection?.clip_id)) return fallback('invalid_decision');
    if (selection.clip_id === 'fallback') return fallback('no_match');
    return result(selection.clip_id, selection.confidence, 'llm_match', 'llm');
  };
}
