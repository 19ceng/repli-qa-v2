import { FALLBACK_ID } from "./catalog.js";
import { sadelestir } from "./text.js";

const yedek = (reason) => ({ clip_id: FALLBACK_ID, confidence: 0, reason, fallback: true, layer: "fallback" });

function sec(query) {
  if (!sadelestir(query)) return yedek("Soru boş");
  return yedek("Katalogda karşılığı bulunamadı");
}

export async function decide(query) {
  const t0 = performance.now();
  return { ...sec(query), latency_ms: Math.round(performance.now() - t0) };
}
