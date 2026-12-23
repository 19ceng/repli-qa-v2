const YEDEK = 'YEDEK';
export async function kararVer(soru, { katalog, llm }) {
  const bas = performance.now();
  const sonuc = (clip_id, layer, confidence, reason) => ({ clip_id, confidence, reason, fallback: clip_id === YEDEK, layer, latency_ms: Math.round(performance.now() - bas) });
  const c = await llm(soru);
  if (!katalog.some((k) => k.clip_id === c?.clip_id)) return sonuc(YEDEK, 'fallback', 0, 'model katalogda olmayan bir klip seçti');
  return sonuc(c.clip_id, 'llm', c.confidence, c.reason);
}
