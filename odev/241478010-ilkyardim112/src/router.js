// JEV System One karar motoru — ilkyardim112
// İskelet: LLM seçicisini doğrudan çağırır. Davranışlar TDD ile tek tek eklenecek.

export function createRouter({ catalog, llm }) {
  return {
    async route(question) {
      const t0 = performance.now();
      const reply = await llm(question, catalog.clips);
      return { ...reply, layer: "llm", latency_ms: performance.now() - t0 };
    },
  };
}
