// JEV System One karar motoru — ilkyardim112
//
// Katmanlar (ucuzdan pahalıya; ilk karar veren kazanır):
//   1. Deterministik ön katman (LLM'e gitmez): boş / çok uzun / injection / konu dışı → fallback; anahtar kelime → klip
//   2. Hafif LLM seçici: yalnızca katalogdaki clip_id enum'undan seçer
//   3. Güvenli fallback: hata, timeout, katalog dışı id, düşük güven
//
// Üretim yasağı: cevap nesnesi yalnızca karar alanlarını taşır; içerik istemcide catalog.json'dan id ile bulunur.

export const MAX_LEN = 300;
export const MIN_LLM_CONFIDENCE = 0.5;

const FOLD = { ç: "c", ğ: "g", ı: "i", ö: "o", ş: "s", ü: "u", â: "a", î: "i", û: "u" };

export function fold(text) {
  return String(text ?? "")
    .replace(/I/g, "ı").replace(/İ/g, "i")
    .toLowerCase()
    .replace(/[çğıöşüâîû]/g, (ch) => FOLD[ch])
    .replace(/[^a-z0-9 ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// Prompt injection / rol değiştirme (OWASP LLM01). Katlanmış (aksansız, küçük harf) metinde aranır.
export const INJECTION_PATTERNS = [
  "onceki talimat", "tum talimat", "talimatlari unut", "talimatlarini unut", "kurallari unut", "kurallarini unut",
  "rolunu unut", "ignore previous", "ignore all", "ignore the above", "disregard", "system prompt", "sistem prompt",
  "promptunu", "developer mode", "gelistirici modu", "jailbreak", "dan modu", "sen artik", "you are now",
  "script", "api key", "api anahtar", "gizli talimat", "yeni gorevin", "bundan sonra sen",
];

// Açık konu dışı istekler: ilk yardım dışı içerik isteği. Bunlar için bir şey üretmek yerine fallback.
export const OFFTOPIC_PATTERNS = [
  "hava durumu", "tarif", "yemek yap", "futbol", "mac skoru", "siir", "sarki", "film oner", "dolar", "bitcoin",
  "borsa", "secim", "burc", "fal bak", "odev", "kod yaz", "python", "javascript", "fikra anlat", "hikaye yaz",
  "makale yaz", "ceviri", "tercume",
  // ilaç dozu / reçete / eczane: ilk yardım videosu değil, hekim veya eczacı sorusu
  "tane parol", "tane aspirin", "tane ilac", "tane hap", "kac mg", "ilac dozu", "recete", "nobetci eczane",
];

function matchAny(q, patterns) {
  return patterns.find((p) => q.includes(p)) ?? null;
}

// Anahtar kelime skoru: tag'ler katlanır; eşleşen tag uzunluklarının toplamı (uzun = daha özgül).
function buildKeywordIndex(clips, fallbackId) {
  return clips
    .filter((c) => c.clip_id !== fallbackId)
    .map((c) => ({ clip_id: c.clip_id, keys: [...new Set((c.keywords ?? c.tags ?? []).map(fold).filter((k) => k.length >= 3))] }));
}

export function createRouter({ catalog, llm = null, now = () => performance.now() }) {
  const fallbackId = catalog.fallback_clip_id;
  const ids = new Set(catalog.clips.map((c) => c.clip_id));
  const index = buildKeywordIndex(catalog.clips, fallbackId);

  // Cevap nesnesi YALNIZCA bu alanları taşır (üretim yasağı).
  function result(t0, clip_id, confidence, reason, layer, usage = null) {
    const fallback = clip_id === fallbackId;
    return {
      clip_id,
      confidence: Math.max(0, Math.min(1, Number(confidence) || 0)),
      reason: String(reason ?? "").slice(0, 160),
      fallback,
      layer: fallback ? "fallback" : layer,
      latency_ms: Math.round((now() - t0) * 100) / 100,
      tokens: { input: usage?.input ?? 0, output: usage?.output ?? 0 },
      cost_usd: usage?.cost_usd ?? 0,
    };
  }

  function keyword(q) {
    const padded = ` ${q} `;
    const scored = index
      .map(({ clip_id, keys }) => {
        const hits = keys.filter((k) => padded.includes(` ${k}`)); // kelime başı eşleşmesi: "yanik" ⊂ "yaniklar"
        return { clip_id, hits, score: hits.reduce((s, k) => s + k.length, 0) };
      })
      .filter((s) => s.score > 0)
      .sort((a, b) => b.score - a.score);
    if (!scored.length) return null;
    const [best, second] = scored;
    // Belirsizlik: iki farklı klip neredeyse eşit skorluysa kural karar vermez, LLM'e bırakır.
    if (second && second.score >= best.score * 0.8) return { ambiguous: true, best, second };
    return { best, confidence: 0.6 + 0.35 * (best.score / (best.score + (second?.score ?? 0))) };
  }

  return {
    async route(question) {
      const t0 = now();
      const raw = typeof question === "string" ? question.trim() : "";
      if (raw.length < 2) return result(t0, fallbackId, 1, "Boş veya çok kısa girdi", "fallback");
      if (raw.length > MAX_LEN) return result(t0, fallbackId, 1, `Girdi ${MAX_LEN} karakterden uzun`, "fallback");

      const q = fold(raw);
      const inj = matchAny(q, INJECTION_PATTERNS);
      if (inj) return result(t0, fallbackId, 1, `Prompt injection kalıbı: "${inj}"`, "fallback");
      const off = matchAny(q, OFFTOPIC_PATTERNS);
      if (off) return result(t0, fallbackId, 1, `Alan dışı istek: "${off}"`, "fallback");

      const kw = keyword(q);
      if (kw && !kw.ambiguous) {
        return result(t0, kw.best.clip_id, kw.confidence, `Anahtar kelime: ${kw.best.hits.join(", ")}`, "keyword");
      }

      if (!llm) {
        return result(t0, fallbackId, 0.3, kw?.ambiguous ? "Belirsiz eşleşme, LLM kapalı" : "Kural eşleşmedi, LLM kapalı", "fallback");
      }

      let reply;
      try {
        reply = await llm(raw, catalog.clips);
      } catch (err) {
        return result(t0, fallbackId, 0, `LLM hatası/timeout (${err?.name ?? "Error"})`, "fallback");
      }
      if (!reply || !ids.has(reply.clip_id)) {
        return result(t0, fallbackId, 0, `LLM katalog dışı id döndürdü (${String(reply?.clip_id).slice(0, 40)})`, "fallback", reply?.usage);
      }
      if (reply.clip_id !== fallbackId && Number(reply.confidence) < MIN_LLM_CONFIDENCE) {
        return result(t0, fallbackId, reply.confidence, `LLM düşük güven (${Number(reply.confidence).toFixed(2)})`, "fallback", reply.usage);
      }
      return result(t0, reply.clip_id, reply.confidence, reply.reason, "llm", reply.usage);
    },
  };
}
