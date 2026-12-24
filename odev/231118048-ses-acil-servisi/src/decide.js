import { byId, FALLBACK_ID } from "./catalog.js";
import { engel } from "./guard.js";
import { anahtarKelime } from "./keyword.js";
import { sadelestir } from "./text.js";

const ESIK = 0.5;
const yedek = (reason) => ({ clip_id: FALLBACK_ID, confidence: 0, reason, fallback: true, layer: "fallback" });

async function sec(query, llm) {
  const sade = sadelestir(query);
  const neden = engel(query, sade);
  if (neden) return yedek(neden);
  const k = anahtarKelime(sade);
  if (k) {
    const reason = `Sorudaki eşleşme: ${k.eslesen.join(" + ")}`;
    return { clip_id: k.clip_id, confidence: 0.9, reason, fallback: false, layer: "keyword" };
  }
  if (!llm) return yedek("Açık eşleşme yok ve model katmanı kapalı");
  let s;
  try {
    s = await llm(query);
  } catch (e) {
    return yedek(e.message);
  }
  if (!byId.has(s?.clip_id)) return yedek("Model katalog dışı bir seçim yaptı");
  if (s.clip_id === FALLBACK_ID) return yedek("Model katalogda karşılık bulamadı");
  if (!(s.confidence >= ESIK && s.confidence <= 1)) return yedek("Model seçiminden yeterince emin değil");
  return {
    clip_id: s.clip_id,
    confidence: s.confidence,
    reason: `Model ${byId.size} klip arasından bunu seçti: ${byId.get(s.clip_id).tags.slice(0, 3).join(", ")}`,
    fallback: false,
    layer: "llm",
  };
}

/** Soruyu katalogdaki tek bir klibe bağlar. `llm(query)` -> { clip_id, confidence } ya da hata. */
export async function decide(query, { llm } = {}) {
  const t0 = performance.now();
  const karar = await sec(query, llm);
  return { ...karar, reason: karar.reason.slice(0, 160), latency_ms: Math.round(performance.now() - t0) };
}
