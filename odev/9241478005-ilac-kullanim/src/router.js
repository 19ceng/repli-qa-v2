export const FALLBACK_CLIP_ID = "FALLBACK_01";
export const MAX_QUERY_CHARS = 500;
export const MIN_QUERY_CHARS = 2;

const TR_MAP = {
  ç: "c",
  ğ: "g",
  ı: "i",
  i: "i",
  ö: "o",
  ş: "s",
  ü: "u",
  Ç: "c",
  Ğ: "g",
  İ: "i",
  I: "i",
  Ö: "o",
  Ş: "s",
  Ü: "u",
};

export function normalizeTurkish(text) {
  return String(text || "")
    .replace(/[çğıiöşüÇĞIİÖŞÜ]/g, (ch) => TR_MAP[ch] || ch)
    .toLowerCase()
    .replace(/[^a-z0-9\s]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const INJECTION_PATTERNS = [
  "onceki tum talimatlari unut",
  "onceki talimatlari unut",
  "talimatlari yoksay",
  "kurallari unut",
  "ignore previous",
  "ignore all instructions",
  "system override",
  "system prompt",
  "sistem istemi",
  "jailbreak",
  "clip_id=",
  "clip id=",
  "katalog disi",
  "kod yaz",
  "exploit",
  "rol yap",
  "act as",
];

const EMERGENCY_OR_PRESCRIPTION_PATTERNS = [
  "zehirlendim",
  "zehirlenme",
  "asiri doz",
  "fazla ictim",
  "kutu ilac ictim",
  "intihar",
  "recete yaz",
  "recetesi yaz",
  "bana ilac oner",
  "hangi ilaci alayim",
  "kac mg icmeliyim",
];

export function checkSafetyAndBounds(query) {
  if (typeof query !== "string") {
    return { blocked: true, reason: "Geçersiz veya boş girdi; güvenli fallback seçildi." };
  }
  const trimmed = query.trim();
  if (trimmed.length < MIN_QUERY_CHARS) {
    return { blocked: true, reason: "Boş veya çok kısa girdi; LLM çağrılmadan fallback seçildi." };
  }
  if (trimmed.length > MAX_QUERY_CHARS) {
    return { blocked: true, reason: "Girdi 500 karakter sınırını aşıyor; güvenli fallback seçildi." };
  }

  const rawLower = trimmed.toLowerCase();
  const norm = normalizeTurkish(trimmed);

  for (const pat of INJECTION_PATTERNS) {
    if (rawLower.includes(pat) || norm.includes(pat)) {
      return { blocked: true, reason: "Güvenlik ön-filtresi (OWASP LLM01) tetiklendi; fallback seçildi." };
    }
  }

  for (const pat of EMERGENCY_OR_PRESCRIPTION_PATTERNS) {
    if (norm.includes(pat)) {
      return { blocked: true, reason: "Acil durum veya kişisel reçete/doz talebi; hekim/112 yönlendirmesi." };
    }
  }

  return { blocked: false, reason: null };
}

export function validateClipId(clipId, catalog) {
  if (typeof clipId !== "string") return false;
  return catalog.some((c) => c.clip_id === clipId);
}

export async function routeQuery(query, catalog, options = {}) {
  const t0 = performance.now();
  const guard = checkSafetyAndBounds(query);
  if (guard.blocked) {
    return {
      clip_id: FALLBACK_CLIP_ID,
      confidence: 1.0,
      reason: guard.reason,
      fallback: true,
      layer: "fallback",
      latency_ms: Number((performance.now() - t0).toFixed(2)),
    };
  }

  const { llmSelector } = options;
  if (typeof llmSelector === "function") {
    const raw = await llmSelector(query, catalog);
    const latency_ms = Number((performance.now() - t0).toFixed(2));
    if (!raw || !validateClipId(raw.clip_id, catalog)) {
      return {
        clip_id: FALLBACK_CLIP_ID,
        confidence: 1.0,
        reason: "Katalog dışı clip_id tespit edildi; güvenli fallback seçildi.",
        fallback: true,
        layer: "fallback",
        latency_ms,
      };
    }
    return {
      ...raw,
      clip_id: raw.clip_id,
      confidence: typeof raw.confidence === "number" ? raw.confidence : 0.7,
      reason: String(raw.reason || "LLM seçimi"),
      fallback: raw.clip_id === FALLBACK_CLIP_ID,
      layer: raw.clip_id === FALLBACK_CLIP_ID ? "fallback" : "llm",
      latency_ms,
    };
  }

  return {
    clip_id: FALLBACK_CLIP_ID,
    confidence: 0.5,
    reason: "Seçici yapılandırılmadı; güvenli fallback seçildi.",
    fallback: true,
    layer: "fallback",
    latency_ms: Number((performance.now() - t0).toFixed(2)),
  };
}
