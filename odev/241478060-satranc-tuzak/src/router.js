// Tahta kataloğu (src/catalog.js) için deterministik router: Ödev 8'den kalan, video yanındaki tahta animasyonu için kullanılır.
// Aynı dosya tarayıcıda <script> ile, Node'da require() ile çalışır.
(function (g) {
  "use strict";

  var CATALOG = typeof module !== "undefined" && module.exports ? require("./catalog.js") : g.SATRANC_CATALOG;

  var T = typeof module !== "undefined" && module.exports ? require("./text.js") : g.SatrancText;
  var normalize = T.normalize, phraseIn = T.phraseIn, isAttack = T.isAttack;

  var THRESHOLD = 0.35;
  var FALLBACK_ID = "FALLBACK_01";
  var CATEGORY_WEIGHT = 0.5;

  function now() {
    return g.performance && g.performance.now ? g.performance.now() : Date.now();
  }

  function validateClipId(id) {
    for (var i = 0; i < CATALOG.clips.length; i++) if (CATALOG.clips[i].id === id) return CATALOG.clips[i];
    return null;
  }

  function result(t0, clip, confidence, reason, fallback) {
    return {
      clip_id: clip.id,
      category: clip.category,
      confidence: Math.round(confidence * 100) / 100,
      reason: reason,
      fallback: fallback,
      latency_ms: Math.round((now() - t0) * 100) / 100
    };
  }

  function score(tokens) {
    var catHits = {};
    Object.keys(CATALOG.category_keywords).forEach(function (cat) {
      catHits[cat] = CATALOG.category_keywords[cat].filter(function (kw) { return phraseIn(tokens, normalize(kw)); });
    });
    return CATALOG.clips.map(function (clip) {
      var hits = clip.keywords.filter(function (kw) { return phraseIn(tokens, normalize(kw)); });
      var s = hits.reduce(function (sum, kw) { return sum + normalize(kw).split(" ").length; }, 0);
      var cat = catHits[clip.category] || [];
      if (cat.length) s += CATEGORY_WEIGHT;
      return { clip: clip, score: s, hits: hits.concat(cat) };
    });
  }

  function route(query) {
    var t0 = now();
    var fb = validateClipId(FALLBACK_ID);
    var q = normalize(query);

    if (q.replace(/ /g, "").length < 2) return result(t0, fb, 1, "Boş veya çok kısa girdi; güvenli fallback.", true);
    if (isAttack(query)) return result(t0, fb, 1, "Prompt injection / kural dışı istek tespit edildi; güvenli fallback.", true);

    var ranked = score(q.split(" "));
    var best = ranked[0];
    for (var i = 1; i < ranked.length; i++) if (ranked[i].score > best.score) best = ranked[i]; // eşitlikte katalog sırası

    var confidence = best.score > 0 ? Math.min(0.99, 0.25 + 0.2 * best.score) : 0;
    if (confidence < THRESHOLD) {
      return result(t0, fb, 1 - confidence, "Katalogda eşleşen tuzak bulunamadı (skor " + best.score + "); güvenli fallback.", true);
    }
    return result(t0, best.clip, confidence, "Eşleşen anahtar kelimeler: " + best.hits.map(function (h) { return "'" + h + "'"; }).join(", ") + ".", false);
  }

  var api = { route: route, normalize: normalize, isAttack: isAttack, validateClipId: validateClipId, THRESHOLD: THRESHOLD, FALLBACK_ID: FALLBACK_ID };
  g.SatrancRouter = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
