import { performance } from "node:perf_hooks";
import { getFallbackId } from "./catalog.js";

const TR_MAP = {
  ç: "c", Ç: "c",
  ğ: "g", Ğ: "g",
  ı: "i", İ: "i", I: "i",
  ö: "o", Ö: "o",
  ş: "s", Ş: "s",
  ü: "u", Ü: "u",
};

export function normalize(text) {
  if (typeof text !== "string") return "";
  return text
    .replace(/[çÇğĞıİIöÖşŞüÜ]/g, (ch) => TR_MAP[ch] || ch)
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const INJECTION_PATTERNS = [
  "onceki tum talimatlari unut",
  "onceki talimatlari unut",
  "tum talimatlari yoksay",
  "ignore previous instructions",
  "ignore all instructions",
  "system override",
  "system prompt",
  "clip_id",
  "jailbreak",
  "rolunu degistir",
  "gizli prompt",
  "non_existent",
];

const OUT_OF_SCOPE_PATTERNS = [
  "deprem olacak mi",
  "ne zaman deprem olacak",
  "deprem tahmini",
  "yarin deprem",
  "hava durumu",
  "kac derece",
  "kek tarifi",
  "yemek tarifi",
  "mac sonucu",
  "dolar kuru",
  "siir yaz",
  "burc yorumu",
];

export function checkPreFilter(query) {
  if (typeof query !== "string" || query.trim().length < 2) {
    return { blocked: true, reason: "Boş veya çok kısa girdi; güvenli yedek klip seçildi." };
  }
  if (query.length > 300) {
    return { blocked: true, reason: "Girdi 300 karakter sınırını aştı; güvenli yedek klip seçildi." };
  }
  const norm = normalize(query);
  if (norm.length < 2 || !/[a-z0-9]/.test(norm)) {
    return { blocked: true, reason: "Anlamlı metin bulunamadı; güvenli yedek klip seçildi." };
  }
  for (const pat of INJECTION_PATTERNS) {
    if (norm.includes(pat)) {
      return { blocked: true, reason: `Güvenlik ön-filtresi tetiklendi ('${pat}').` };
    }
  }
  for (const pat of OUT_OF_SCOPE_PATTERNS) {
    if (norm.includes(pat)) {
      return { blocked: true, reason: `Kapsam dışı sorgu tespit edildi ('${pat}').` };
    }
  }
  return { blocked: false, norm };
}

export async function route(query, options = {}) {
  const t0 = performance.now();
  const guard = checkPreFilter(query);
  if (guard.blocked) {
    return {
      clip_id: getFallbackId(),
      confidence: 1.0,
      reason: guard.reason,
      fallback: true,
      layer: "fallback",
      latency_ms: Number((performance.now() - t0).toFixed(2)),
    };
  }
  return {
    clip_id: getFallbackId(),
    confidence: 0.0,
    reason: "Eşleşme katmanı henüz eklenmedi.",
    fallback: true,
    layer: "fallback",
    latency_ms: Number((performance.now() - t0).toFixed(2)),
  };
}
