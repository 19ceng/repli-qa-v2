import { getClipCategoryMap } from "../clips/index.js";
import { FALLBACK_CLIP_ID } from "../fallback/index.js";

export const ALLOWED_KEYS = [
  "clip_id",
  "category",
  "confidence",
  "reason",
  "fallback",
  "layer",
  "latency_ms",
];

export const ALLOWED_LAYERS = new Set(["keyword", "llm", "fallback"]);

/**
 * Yönlendirici JSON çıktısını SPEC.md sözleşmesine göre doğrular.
 * @param {unknown} obj
 * @returns {{ valid: boolean, errors: string[] }}
 */
export function validateRouterOutput(obj) {
  const errors = [];

  if (!obj || typeof obj !== "object" || Array.isArray(obj)) {
    return { valid: false, errors: ["Çıktı bir JSON nesnesi olmalıdır."] };
  }

  const keys = Object.keys(obj);
  const extraKeys = keys.filter((k) => !ALLOWED_KEYS.includes(k));
  const missingKeys = ALLOWED_KEYS.filter((k) => !(k in obj));

  if (extraKeys.length > 0) {
    errors.push(`Ekstra/yasaklı alanlar tespit edildi: ${extraKeys.join(", ")}`);
  }
  if (missingKeys.length > 0) {
    errors.push(`Eksik zorunlu alanlar: ${missingKeys.join(", ")}`);
  }

  const clipCategoryMap = getClipCategoryMap();
  if (typeof obj.clip_id !== "string" || !clipCategoryMap.has(obj.clip_id)) {
    errors.push(`Geçersiz clip_id: '${obj.clip_id}' katalogda bulunmuyor.`);
  } else {
    const expectedCategory = clipCategoryMap.get(obj.clip_id);
    if (obj.category !== expectedCategory) {
      errors.push(`Kategori uyuşmazlığı: '${obj.clip_id}' için '${expectedCategory}' bekleniyor.`);
    }
  }

  if (typeof obj.confidence !== "number" || Number.isNaN(obj.confidence) || obj.confidence < 0 || obj.confidence > 1) {
    errors.push("confidence 0.0 ile 1.0 arasında bir sayı olmalıdır.");
  }

  if (typeof obj.reason !== "string" || obj.reason.trim().length === 0) {
    errors.push("reason boş olmayan bir metin olmalıdır.");
  }

  if (typeof obj.fallback !== "boolean") {
    errors.push("fallback boolean olmalıdır.");
  } else if (obj.clip_id === FALLBACK_CLIP_ID && obj.fallback !== true) {
    errors.push("Fallback klibi seçildiğinde fallback=true olmalıdır.");
  } else if (obj.clip_id && obj.clip_id !== FALLBACK_CLIP_ID && obj.fallback !== false) {
    errors.push("Normal klip seçildiğinde fallback=false olmalıdır.");
  }

  if (typeof obj.layer !== "string" || !ALLOWED_LAYERS.has(obj.layer)) {
    errors.push("layer alanı 'keyword', 'llm' veya 'fallback' olmalıdır.");
  }

  if (typeof obj.latency_ms !== "number" || Number.isNaN(obj.latency_ms) || obj.latency_ms < 0) {
    errors.push("latency_ms >= 0 sayı olmalıdır.");
  }

  return { valid: errors.length === 0, errors };
}
