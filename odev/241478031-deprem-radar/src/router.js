import { performance } from "node:perf_hooks";
import { getClipMap, getFallbackId, isValidClipId, loadCatalog } from "./catalog.js";
import { callLlmSelector } from "./llm.js";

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

const GENERIC_TOKENS = new Set([
  "deprem", "depremde", "depremi", "aninda", "sirada", "sirasinda",
  "nasil", "nedir", "ne", "yapmali", "yapmaliyim", "yapilir", "olursa",
  "sonra", "sonrasi", "once", "oncesi", "icin", "gerekir", "lazim",
  "bir", "ve", "ile", "mi", "mu", "mı", "da", "de", "en", "cok",
]);

function charTrigrams(str) {
  const s = str.trim();
  const out = new Set();
  if (s.length < 3) {
    if (s) out.add(s);
    return out;
  }
  for (let i = 0; i <= s.length - 3; i += 1) {
    out.add(s.slice(i, i + 3));
  }
  return out;
}

function jaccard(a, b) {
  if (!a.size || !b.size) return 0;
  let inter = 0;
  for (const x of a) if (b.has(x)) inter += 1;
  return inter / (a.size + b.size - inter);
}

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

export function scoreCatalog(normQuery) {
  const fallbackId = getFallbackId();
  const tokens = normQuery.split(" ").filter(Boolean);
  const specificTokens = tokens.filter((t) => !GENERIC_TOKENS.has(t) && t.length >= 2);
  const qGrams = charTrigrams(normQuery);

  const scored = [];
  for (const clip of loadCatalog().clips) {
    if (clip.clip_id === fallbackId) continue;
    let score = 0;
    const hits = [];

    for (const rawTag of clip.tags) {
      const tag = normalize(rawTag);
      if (!tag) continue;
      if (normQuery.includes(tag)) {
        const w = tag.includes(" ") ? 4.4 : (GENERIC_TOKENS.has(tag) ? 0.8 : 3.0);
        score += w;
        hits.push(rawTag);
        continue;
      }
      const tagParts = tag.split(" ").filter((p) => p.length >= 3 && !GENERIC_TOKENS.has(p));
      let partHits = 0;
      for (const p of tagParts) {
        if (specificTokens.some((t) => t === p || (p.length >= 4 && (t.startsWith(p) || p.startsWith(t))))) {
          partHits += 1;
        }
      }
      if (partHits > 0) {
        score += partHits * 1.45;
        if (!hits.includes(rawTag)) hits.push(rawTag);
      }
    }

    const titleNorm = normalize(clip.title);
    for (const tok of specificTokens) {
      if (tok.length >= 4 && titleNorm.includes(tok)) {
        score += 1.1;
      }
    }

    const sim = jaccard(qGrams, charTrigrams(`${titleNorm} ${clip.tags.map(normalize).join(" ")}`));
    if (sim >= 0.14) score += sim * 4.2;

    // Baglam ayirimi (kisa/yakin klipler arasinda)
    if (clip.clip_id === "CANTA_NEREDE_YENILE_18" && (normQuery.includes("nereye") || normQuery.includes("kac ay") || normQuery.includes("yenile") || normQuery.includes("6 ay"))) {
      score += 3.5;
    }
    if (clip.clip_id === "CANTA_GIDA_ILAC_17" && (normQuery.includes("ilac") || normQuery.includes("bebek") || normQuery.includes("evcil") || normQuery.includes("kedi") || normQuery.includes("kopek") || normQuery.includes("evrak") || normQuery.includes("kimlik"))) {
      score += 3.0;
    }
    if (clip.clip_id === "COCUK_COK_KAPAN_02" && (normQuery.includes("cocuk") || normQuery.includes("kizilay") || normQuery.includes("kaplumbaga"))) {
      score += 3.0;
    }
    if (clip.clip_id === "HAYAT_UCGENI_14" && (normQuery.includes("ucgen") || normQuery.includes("buzdolabi"))) {
      score += 3.5;
    }
    if (clip.clip_id === "OTOPARK_ARAC_08" && (normQuery.includes("otopark") || normQuery.includes("garaj"))) {
      score += 3.5;
    }
    if (clip.clip_id === "GAZ_ELEKTRIK_VANA_19" && (normQuery.includes("gaz") || normQuery.includes("vana") || normQuery.includes("salter") || normQuery.includes("elektrik") || normQuery.includes("kivilcim"))) {
      score += 2.6;
    }

    scored.push({ clip_id: clip.clip_id, score: Number(score.toFixed(3)), hits: hits.slice(0, 3) });
  }

  scored.sort((a, b) => b.score - a.score);
  return scored;
}

const KEYWORD_HIGH_THRESHOLD = 3.0;
const KEYWORD_MIN_ACCEPT = 1.65;

function makeDecision(clipId, confidence, reason, layer, t0) {
  const fallbackId = getFallbackId();
  const valid = isValidClipId(clipId);
  const finalId = valid ? clipId : fallbackId;
  const isFallback = finalId === fallbackId;
  const finalLayer = !valid || isFallback ? "fallback" : layer;
  const safeReason = String(reason || "Katalog eşleşmesi.").slice(0, 160);
  const conf = Number.isFinite(Number(confidence))
    ? Math.max(0, Math.min(1, Number(confidence)))
    : 0;

  return {
    clip_id: finalId,
    confidence: Number(conf.toFixed(3)),
    reason: valid ? safeReason : `Katalog dışı clip_id engellendi; güvenli yedek klip seçildi.`,
    fallback: isFallback,
    layer: finalLayer,
    latency_ms: Number((performance.now() - t0).toFixed(2)),
  };
}

export async function route(query, options = {}) {
  const t0 = performance.now();
  const fallbackId = getFallbackId();

  // Asama 1a: Bosluk, uzunluk, prompt injection, kapsam disi
  const guard = checkPreFilter(query);
  if (guard.blocked) {
    return makeDecision(fallbackId, 1.0, guard.reason, "fallback", t0);
  }

  // Asama 1b: Deterministik agirlikli anahtar kelime katmani
  const ranked = scoreCatalog(guard.norm);
  const top = ranked[0];
  const second = ranked[1] || { score: 0 };
  const margin = top.score - second.score;
  const localConf = top.score < KEYWORD_MIN_ACCEPT
    ? Math.min(0.45, top.score / 4)
    : Math.min(0.98, 0.58 + top.score * 0.055 + Math.max(0, margin) * 0.03);

  if (!options.forceLlm && top.score >= KEYWORD_HIGH_THRESHOLD && margin >= 0.6) {
    const hitTxt = top.hits.length ? top.hits.join(", ") : "benzerlik";
    return makeDecision(
      top.clip_id,
      localConf,
      `keyword: '${hitTxt}' eşleşti`,
      "keyword",
      t0
    );
  }

  // Asama 2: Belirsiz sorularda hafif LLM secici (sadece clip_id enum)
  const llmCaller = options.llmFn || (options.useLlm !== false ? callLlmSelector : null);
  if (llmCaller) {
    try {
      const llmRes = await llmCaller(query, options);
      if (llmRes && typeof llmRes === "object") {
        if (isValidClipId(llmRes.clip_id)) {
          return makeDecision(
            llmRes.clip_id,
            llmRes.confidence ?? 0.8,
            llmRes.reason || "llm katalog seçimi",
            "llm",
            t0
          );
        }
        return makeDecision(
          fallbackId,
          0.0,
          `LLM katalog dışı clip_id ('${llmRes.clip_id}') döndürdü; fallback seçildi.`,
          "fallback",
          t0
        );
      }
    } catch (err) {
      return makeDecision(
        fallbackId,
        0.0,
        `LLM hatası veya zaman aşımı (${err?.name || "Error"}); güvenli fallback seçildi.`,
        "fallback",
        t0
      );
    }
  }

  // LLM anahtari yoksa ama deterministik aday kabul esigi ustundeyse sec
  if (!options.forceLlm && top.score >= KEYWORD_MIN_ACCEPT) {
    const hitTxt = top.hits.length ? top.hits.join(", ") : "3-gram";
    return makeDecision(
      top.clip_id,
      localConf,
      `keyword: '${hitTxt}' eşleşti (yerel mod)`,
      "keyword",
      t0
    );
  }

  return makeDecision(
    fallbackId,
    0.35,
    "Yeterli deprem hazırlığı sinyali bulunamadı; güvenli yedek klip seçildi.",
    "fallback",
    t0
  );
}

/**
 * Bonus (+10) diferansiyel kiyaslama icin yalin (yalnizca tam etiket) anahtar kelime motoru.
 */
export async function baselineKeywordRoute(query) {
  const t0 = performance.now();
  const fallbackId = getFallbackId();
  const guard = checkPreFilter(query);
  if (guard.blocked) {
    return makeDecision(fallbackId, 1.0, guard.reason, "fallback", t0);
  }
  const low = query.trim().toLowerCase();
  for (const clip of loadCatalog().clips) {
    if (clip.clip_id === fallbackId) continue;
    for (const tag of clip.tags) {
      if (low.includes(tag.toLowerCase())) {
        return makeDecision(clip.clip_id, 0.75, `baseline: '${tag}'`, "keyword", t0);
      }
    }
  }
  return makeDecision(fallbackId, 0.3, "baseline: eşleşme yok", "fallback", t0);
}

/**
 * Uretim yasagi garantisi: oynatilacak her alan (embed_url, source_url, start_s, end_s, transcript)
 * YALNIZCA catalog.json icindeki kayittan okunur.
 */
export function resolvePlayback(decision) {
  const map = getClipMap();
  const clip = map.get(decision?.clip_id) || map.get(getFallbackId());
  return {
    clip_id: clip.clip_id,
    title: clip.title,
    channel: clip.channel,
    category: clip.category,
    source_url: clip.source_url,
    video_id: clip.video_id,
    start_s: clip.start_s,
    end_s: clip.end_s,
    transcript: clip.transcript,
    embed_url: `https://www.youtube.com/embed/${clip.video_id}?start=${clip.start_s}&end=${clip.end_s}&autoplay=1&rel=0`,
  };
}
