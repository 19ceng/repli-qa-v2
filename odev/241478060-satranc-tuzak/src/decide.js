// JEV System One karar motoru: soru → catalog.json içindeki TEK bir video aralığı.
// Aşama 1 deterministik (boş / çok uzun / saldırı / anahtar kelime), Aşama 2 hafif LLM seçici, sonra güvenli fallback.
// Bu dosya hiçbir içerik üretmez: yalnızca katalogdaki bir clip_id'yi seçer.
(function (g) {
  "use strict";

  var T = typeof module !== "undefined" && module.exports ? require("./text.js") : g.SatrancText;

  var CONTRACT_KEYS = ["clip_id", "confidence", "reason", "fallback", "layer", "latency_ms"];
  var FALLBACK_ID = "FALLBACK_01";
  var THRESHOLD = 0.35;
  var CATEGORY_WEIGHT = 0.5;
  var DEFAULT_TIMEOUT_MS = 3000;
  var REASON_MAX = 200;

  function now() {
    return g.performance && g.performance.now ? g.performance.now() : Date.now();
  }

  function findClip(catalog, id) {
    for (var i = 0; i < catalog.clips.length; i++) if (catalog.clips[i].clip_id === id) return catalog.clips[i];
    return null;
  }

  // Sözleşmedeki alanlar dışında hiçbir şey dönmez (üretim yasağı). usage yalnızca sayılardır.
  function answer(t0, clipId, confidence, reason, layer, usage) {
    var out = {
      clip_id: clipId,
      confidence: Math.round(Math.max(0, Math.min(1, confidence)) * 100) / 100,
      reason: String(reason).slice(0, REASON_MAX),
      fallback: clipId === FALLBACK_ID,
      layer: layer,
      latency_ms: Math.round((now() - t0) * 100) / 100
    };
    if (usage) {
      var u = {};
      ["prompt_tokens", "completion_tokens", "cost_usd"].forEach(function (k) { if (typeof usage[k] === "number") u[k] = usage[k]; });
      out.usage = u;
    }
    return out;
  }

  function fallback(t0, reason, usage) {
    return answer(t0, FALLBACK_ID, 1, reason, "fallback", usage);
  }

  function score(tokens, catalog) {
    var catKw = catalog.category_keywords || {};
    var catHits = {};
    Object.keys(catKw).forEach(function (cat) {
      catHits[cat] = catKw[cat].filter(function (kw) { return T.phraseIn(tokens, T.normalize(kw)); });
    });
    return catalog.clips.filter(function (c) { return c.clip_id !== FALLBACK_ID; }).map(function (clip) {
      var hits = (clip.tags || []).filter(function (kw) { return T.phraseIn(tokens, T.normalize(kw)); });
      var s = hits.reduce(function (sum, kw) { return sum + T.normalize(kw).split(" ").length; }, 0);
      var cat = catHits[clip.category] || [];
      // Kategori kelimesi ("gambit", "mat kalıbı") yalnızca etiketle eşleşmiş klipler arasında ağırlık ekler;
      // tek başına bir klip seçtirmez.
      if (s > 0 && cat.length) s += CATEGORY_WEIGHT;
      return { clip: clip, score: s, hits: hits.concat(s > 0 ? cat : []) };
    });
  }

  // Aşama 1. Karar verebildiyse sonucu, veremediyse null döner (o zaman Aşama 2'ye gidilir).
  function keywordStage(query, catalog, t0) {
    var raw = query == null ? "" : String(query);
    if (raw.length > T.MAX_INPUT) return fallback(t0, "Girdi çok uzun (" + raw.length + " karakter); güvenli fallback.");
    var q = T.normalize(raw);
    if (q.replace(/ /g, "").length < 2) return fallback(t0, "Boş veya çok kısa girdi; güvenli fallback.");
    if (T.isAttack(raw)) return fallback(t0, "Prompt injection / kural dışı istek tespit edildi; güvenli fallback.");

    var ranked = score(q.split(" "), catalog).sort(function (a, b) { return b.score - a.score; });
    var best = ranked[0];
    if (!best || best.score <= 0) return null;
    if (ranked[1] && ranked[1].score === best.score) return null; // belirsiz: iki klip eşit, karar LLM'in
    var confidence = Math.min(0.99, 0.25 + 0.2 * best.score);
    if (confidence < THRESHOLD) return null;
    return answer(t0, best.clip.clip_id, confidence, "Eşleşen etiketler: " + best.hits.map(function (h) { return "'" + h + "'"; }).join(", "), "keyword");
  }

  function withTimeout(promise, ms) {
    var timer;
    var timeout = new Promise(function (_, reject) { timer = setTimeout(function () { reject(new Error("zaman aşımı (" + ms + " ms)")); }, ms); });
    return Promise.race([promise, timeout]).finally(function () { clearTimeout(timer); });
  }

  // opts: { catalog, selectClip?: async (query, menu) => {clip_id, reason?, confidence?, usage?}, timeoutMs? }
  async function decide(query, opts) {
    var t0 = now();
    var catalog = opts.catalog;
    var early = keywordStage(query, catalog, t0);
    if (early) return early;
    if (typeof opts.selectClip !== "function") return fallback(t0, "Katalogda eşleşen klip yok ve LLM katmanı kapalı; güvenli fallback.");

    var menu = catalog.clips.map(function (c) { return { clip_id: c.clip_id, title: c.title, tags: c.tags }; });
    var picked;
    try {
      picked = await withTimeout(Promise.resolve().then(function () { return opts.selectClip(String(query), menu); }), opts.timeoutMs || DEFAULT_TIMEOUT_MS);
    } catch (e) {
      return fallback(t0, "LLM katmanı başarısız (" + e.message + "); güvenli fallback.");
    }
    var usage = picked && picked.usage;
    var clip = picked && findClip(catalog, picked.clip_id);
    if (!clip) return fallback(t0, "LLM katalog dışı bir clip_id döndürdü (" + String(picked && picked.clip_id).slice(0, 40) + "); güvenli fallback.", usage);
    if (clip.clip_id === FALLBACK_ID) return fallback(t0, "LLM uygun klip bulamadı; güvenli fallback.", usage);
    var conf = typeof picked.confidence === "number" ? picked.confidence : 0.6;
    return answer(t0, clip.clip_id, conf, "LLM seçimi: " + (picked.reason ? String(picked.reason) : clip.title), "llm", usage);
  }

  var api = { decide: decide, keywordStage: keywordStage, CONTRACT_KEYS: CONTRACT_KEYS, FALLBACK_ID: FALLBACK_ID, THRESHOLD: THRESHOLD };
  g.SatrancDecide = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
