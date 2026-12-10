import { FALLBACK_ID, isCatalogId } from "./catalog";
import { JevError, jevChoose } from "./jev";
import { prefilter } from "./prefilter";
import type { DecideDeps, Decision, Layer } from "./types";

const round = (x: number) => Math.round(x * 100) / 100;

export async function decide(question: string, deps: DecideDeps): Promise<Decision> {
  const t0 = performance.now();
  const done = (clip_id: string, layer: Layer, confidence: number, reason: string): Decision => ({
    clip_id, confidence: round(confidence), reason, fallback: clip_id === FALLBACK_ID, layer: clip_id === FALLBACK_ID ? "fallback" : layer,
    latency_ms: Math.round(performance.now() - t0),
  });
  const text = question.trim();

  // Aşama 1: deterministik ön katman (LLM'e gitmez).
  const pre = prefilter(text);
  if (pre.kind === "fallback") return done(FALLBACK_ID, "fallback", 1, pre.reason);
  if (pre.kind === "keyword") return done(pre.clip_id, "keyword", pre.confidence, pre.reason);

  // Aşama 2: JEV seçici. Anahtar yoksa (yerel demo) zayıf anahtar kelime eşleşmesi ya da yedek klip.
  if (!deps.jev) return pre.best ? done(pre.best.clip_id, "keyword", 0.5, "zayıf anahtar kelime eşleşmesi (JEV kapalı)") : done(FALLBACK_ID, "fallback", 0, "JEV kapalı, anahtar kelime yok");
  try {
    const r = await jevChoose(deps.jev, text, deps.fetchImpl);
    if (!isCatalogId(r.choice)) return done(FALLBACK_ID, "fallback", 0, `JEV katalog dışı kimlik döndü (${String(r.choice).slice(0, 40)})`);
    if (r.choice === FALLBACK_ID) return done(FALLBACK_ID, "fallback", r.confidence, "JEV: alan dışı");
    if (r.confidence < deps.jev.minConfidence) return done(FALLBACK_ID, "fallback", r.confidence, `JEV güveni düşük (${round(r.confidence)})`);
    return done(r.choice, "llm", r.confidence, `JEV seçimi`);
  } catch (e) {
    return done(FALLBACK_ID, "fallback", 0, `JEV hatası (${e instanceof JevError ? (e.code === "http" || e.code === "auth" ? e.message : e.code) : "bilinmiyor"})`);
  }
}
