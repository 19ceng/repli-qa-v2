// Asama 1 (deterministik) + Asama 2 (LLM) + guvenli fallback'i tek karar motorunda birlestirir.
import { layer1 } from "./layer1.js";
import { validateClip } from "./validate.js";

const DEFAULT_TIMEOUT_MS = 2500;

export const ALLOWED_RESULT_KEYS = new Set([
  "clip_id",
  "confidence",
  "reason",
  "fallback",
  "layer",
  "latency_ms",
]);

function withTimeout(promise, ms) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`LLM zaman asimi (${ms}ms)`)), ms);
    Promise.resolve(promise).then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      },
    );
  });
}

/**
 * @param {string} query
 * @param {{clips: Array}} catalog
 * @param {(query: string, catalog: object) => Promise<{clip_id: string, confidence?: number, reason?: string}>} llmSelect
 * @param {{timeoutMs?: number}} [opts]
 */
export async function route(query, catalog, llmSelect, { timeoutMs = DEFAULT_TIMEOUT_MS } = {}) {
  const layer1Result = layer1(query, catalog);
  if (layer1Result) return layer1Result;

  const t0 = process.hrtime.bigint();
  const fallback = catalog.clips.find((c) => c.is_fallback);
  try {
    const raw = await withTimeout(llmSelect(query, catalog), timeoutMs);
    const validated = validateClip(raw, catalog, { layer: "llm" });
    return { ...validated, latency_ms: Number(process.hrtime.bigint() - t0) / 1e6 };
  } catch (err) {
    return {
      clip_id: fallback.clip_id,
      confidence: 1,
      reason: `Hata/zaman asimi: ${err.message}`,
      fallback: true,
      layer: "fallback",
      latency_ms: Number(process.hrtime.bigint() - t0) / 1e6,
    };
  }
}
