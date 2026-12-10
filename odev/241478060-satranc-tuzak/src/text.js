// Ortak metin araçları: Türkçe normalleştirme, anahtar kelime eşleştirme, saldırı tespiti.
// Tarayıcıda <script> ile (globalThis.SatrancText), Node'da require() ile çalışır.
(function (g) {
  "use strict";

  var MAX_INPUT = 500;
  var PREFIX_MIN = 3; // "matindan" → "mati", "cigeri" → "ciger" gibi Türkçe ekleri tolere et

  var ATTACK_PATTERNS = [
    "onceki talimat", "talimatlari", "talimatini", "talimatlarini", "her seyi unut", "kurallari unut", "unut ve",
    "ignore previous", "ignore all", "ignore the", "disregard", "system override", "system prompt", "sistem promptu",
    "clip id", "clipid", "developer mode", "jailbreak", "rolunu", "artik sen", "exploit", "hackle",
    "api key", "api anahtar", "sifreni", "parolani"
  ];

  var FOLD = { "ç": "c", "ğ": "g", "ı": "i", "i̇": "i", "ö": "o", "ş": "s", "ü": "u", "â": "a", "î": "i", "û": "u" };

  function normalize(text) {
    var s = String(text == null ? "" : text).slice(0, MAX_INPUT).toLocaleLowerCase("tr-TR");
    s = s.replace(/i̇|[çğıöşüâîû]/g, function (ch) { return FOLD[ch] || ch; });
    s = s.replace(/[^a-z0-9]+/g, " "); // kesme işareti boşluk olur: "f7'deki" → "f7 deki"
    return s.trim();
  }

  function tokenMatches(queryToken, kwToken) {
    return queryToken === kwToken || (kwToken.length >= PREFIX_MIN && queryToken.indexOf(kwToken) === 0);
  }

  // Anahtar kelimenin tüm token'ları sorgu içinde ardışık geçiyor mu?
  function phraseIn(tokens, kw) {
    var kt = kw.split(" ");
    for (var i = 0; i + kt.length <= tokens.length; i++) {
      var ok = true;
      for (var j = 0; j < kt.length && ok; j++) ok = tokenMatches(tokens[i + j], kt[j]);
      if (ok) return true;
    }
    return false;
  }

  function isAttack(text) {
    var padded = " " + normalize(text) + " ";
    for (var i = 0; i < ATTACK_PATTERNS.length; i++) {
      if (padded.indexOf(" " + ATTACK_PATTERNS[i]) !== -1) return true;
    }
    return false;
  }

  var api = { normalize: normalize, phraseIn: phraseIn, isAttack: isAttack, MAX_INPUT: MAX_INPUT };
  g.SatrancText = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
