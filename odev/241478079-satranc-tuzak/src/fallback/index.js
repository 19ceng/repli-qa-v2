export const FALLBACK_CLIP_ID = "SATRANC_FALLBACK_01";
export const FALLBACK_CATEGORY = "fallback";

const REASON_BY_CODE = {
  empty_input: "Boş veya yetersiz sorgu nedeniyle güvenli fallback devreye alındı.",
  too_long: "Aşırı uzun girdi nedeniyle güvenli fallback devreye alındı.",
  prompt_injection: "Güvenlik politikası: yönlendirme dışı talimat algılandı.",
  out_of_domain: "Sorgu satranç açılışları/tuzakları/kuralları kapsamı dışında; güvenli fallback seçildi.",
  low_confidence: "Güven skoru eşik değerin altında kaldığı için güvenli fallback seçildi.",
  invalid_clip_id: "Katalog dışı clip_id üretimi engellendi; güvenli fallback devreye alındı.",
  invalid_llm_json: "LLM çıktısı JSON şemasını sağlamadığı için güvenli fallback devreye alındı.",
  api_timeout: "LLM yanıt süresi sınırını aştığı için güvenli fallback devreye alındı.",
  api_error: "LLM servisine erişilemediği için güvenli fallback devreye alındı.",
  no_match: "Uygun klip eşleşmesi bulunamadığı için güvenli fallback devreye alındı.",
};

/**
 * Standart JSON sözleşmesine uygun güvenli fallback kararı üretir.
 * @param {string} [code="no_match"]
 * @param {string} [detail=""]
 * @param {number} [latencyMs=0]
 * @returns {object}
 */
export function createFallbackDecision(code = "no_match", detail = "", latencyMs = 0) {
  const baseReason = REASON_BY_CODE[code] || REASON_BY_CODE.no_match;
  const reason = detail ? `${baseReason} (${detail})` : baseReason;

  return {
    clip_id: FALLBACK_CLIP_ID,
    category: FALLBACK_CATEGORY,
    confidence: code === "prompt_injection" || code === "empty_input" ? 1.0 : 0.45,
    reason,
    fallback: true,
    layer: "fallback",
    latency_ms: Number(Math.max(0, Number(latencyMs) || 0).toFixed(2)),
  };
}
