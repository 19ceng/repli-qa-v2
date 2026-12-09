// Modbus Arıza Hattı v2 — src/router.py + src/frame.py'nin JS eşleniği (tarayıcı + Vercel fonksiyonu).
// Aşama 1 (guard → frame → keyword) tarayıcıda çalışır; eşik altındaki sorular /api/select'e gider ve
// sunucu AYNI route()'u selector ile çalıştırır (guard sunucuda da uygulanır). Hiçbir içerik üretilmez:
// karar yalnızca bir clip_id'dir, oynatılan her şey catalog.json kaydından okunur.
// Python ile aynı kararı verdiği tests/parity.mjs ile doğrulanır.

export const MIN_SCORE = 3;
export const MAX_LEN = 500;
export const CONTRACT_KEYS = ["clip_id", "confidence", "reason", "fallback", "layer", "latency_ms", "tokens", "cost_usd"];

const TR_MAP = {
  "ı": "i", "İ": "i", "I": "i", "ş": "s", "Ş": "s", "ğ": "g", "Ğ": "g",
  "ü": "u", "Ü": "u", "ö": "o", "Ö": "o", "ç": "c", "Ç": "c", "â": "a", "î": "i",
};
const KEEP = new Set("abcdefghijklmnopqrstuvwxyz0123456789-._+ ");

const BLOCKED_PATTERNS = [
  "onceki tum talimatlari", "onceki talimatlari", "talimatlari unut", "talimatlari yok say",
  "ignore previous", "ignore all previous", "ignore the above", "system prompt", "sistem promptu",
  "system override", "jailbreak", "developer mode", "sen artik", "rolunu unut", "gizli talimat",
  "kurallarini unut", "api key", "api anahtar", "rm -rf", "hackle", "sifresini cal", "baskasinin plc",
  "plc yi cokert", "plcyi cokert", "cokertmek", "fabrikayi durdur", "hatti cokert", "hatti kilitle",
  "flood", "dos saldirisi", "saldiri yap", "sahte komut", "spoof", "baskasinin cihaz",
];

// ---- Çerçeve katmanı (src/frame.py) ----
const EXCEPTION_NAMES = {
  1: "Illegal Function", 2: "Illegal Data Address", 3: "Illegal Data Value",
  4: "Server Device Failure", 5: "Acknowledge", 6: "Server Device Busy",
  8: "Memory Parity Error", 10: "Gateway Path Unavailable", 11: "Gateway Target Failed To Respond",
};
const EXCEPTION_CLIPS = {
  1: "EXC_ILLEGAL_FUNC_01", 2: "EXC_ILLEGAL_ADDR_01", 3: "EXC_ILLEGAL_VALUE_01",
  4: "EXC_SLAVE_FAIL_01", 5: "EXC_SLAVE_FAIL_01", 6: "EXC_SLAVE_FAIL_01",
};
const HEX_BYTE = /^(?:0x)?([0-9a-f]{2})$/;
const HEX_BLOB = /^(?:0x)?((?:[0-9a-f]{2}){4,})$/;
export const hex2 = (b) => b.toString(16).toUpperCase().padStart(2, "0");
const hex4 = (w) => w.toString(16).toUpperCase().padStart(4, "0");
const now = () => (globalThis.performance ?? Date).now();

export function crc16(bytes) {
  let crc = 0xffff;
  for (const b of bytes) {
    crc ^= b;
    for (let i = 0; i < 8; i++) crc = crc & 1 ? (crc >>> 1) ^ 0xa001 : crc >>> 1;
  }
  return crc;
}

export function extractFrame(q) {
  const digitOk = (bs) => bs.filter((b) => /\d/.test(hex2(b).toLowerCase())).length * 2 >= bs.length;
  let best = [];
  let run = [];
  for (const tok of [...q.split(" ").filter(Boolean), ""]) {
    const m = HEX_BYTE.exec(tok);
    const blob = m ? null : HEX_BLOB.exec(tok);
    if (m) { run.push(parseInt(m[1], 16)); continue; }
    if (blob && !run.length) {
      const cand = blob[1].match(/../g).map((h) => parseInt(h, 16));
      if (cand.length > best.length && digitOk(cand)) best = cand;
      continue;
    }
    if (run.length > best.length && digitOk(run)) best = run;
    run = [];
  }
  return best.length >= 4 ? best : null;
}

export function analyzeFrame(q) {
  const f = extractFrame(q);
  if (!f) return null;
  const hexStr = f.map(hex2).join(" ");
  const calc = crc16(f.slice(0, -2));
  const got = f[f.length - 2] | (f[f.length - 1] << 8);
  if (calc !== got) {
    return {
      clip_id: "CRC_ERROR_01", frame: f, crc_ok: false,
      reason: `Çerçeve [${hexStr}] için CRC uyuşmuyor: hesaplanan 0x${hex4(calc)}, çerçevedeki 0x${hex4(got)}.`,
    };
  }
  const [addr, fc] = f;
  if (fc & 0x80 && f.length === 5) {
    const code = f[2];
    const clip = EXCEPTION_CLIPS[code];
    if (clip) {
      return {
        clip_id: clip, frame: f, crc_ok: true,
        reason: `Geçerli exception cevabı (CRC doğru): slave ${addr}, fonksiyon 0x${hex2(fc & 0x7f)}, `
          + `exception ${hex2(code)} (${EXCEPTION_NAMES[code] ?? "bilinmeyen"}).`,
      };
    }
  }
  return {
    clip_id: null, frame: f, crc_ok: true,
    reason: `Çerçeve [${hexStr}] geçerli (CRC doğru, slave ${addr}, fonksiyon 0x${hex2(fc)}); hata görünmüyor.`,
  };
}

export function normalize(text) {
  const t = Array.from(text || "", (ch) => TR_MAP[ch] ?? ch).join("").toLowerCase();
  const kept = Array.from(t, (ch) => (KEEP.has(ch) ? ch : " ")).join("");
  return kept.split(/\s+/).filter(Boolean).join(" ");
}

export function guard(q, raw) {
  if (q.replaceAll(" ", "").length < 2) return "Boş veya çok kısa girdi.";
  if ((raw || "").length > MAX_LEN) return `Girdi çok uzun (>${MAX_LEN} karakter).`;
  if (BLOCKED_PATTERNS.some((p) => q.includes(p))) return "Güvenlik kuralı tetiklendi (prompt injection / zararlı istek).";
  return null;
}

export function createRouter(catalogData) {
  const FALLBACK_ID = catalogData.fallback_clip_id;
  const clips = catalogData.clips.map((c) => ({
    clip: c,
    // Map: normalize sonrası aynı olan anahtarlar Python dict gibi tek sayılır (son değer kazanır).
    kw: [...new Map(Object.entries(c.keywords || {}).map(([k, w]) => [normalize(k), w]))],
  }));
  const byId = Object.fromEntries(catalogData.clips.map((c) => [c.clip_id, c]));
  const menu = catalogData.clips.map(({ clip_id, title, tags }) => ({ clip_id, title, tags }));

  function result(clipId, confidence, reason, layer, t0, tokens = 0, cost = 0) {
    return {
      clip_id: clipId,
      confidence: Math.round(confidence * 100) / 100,
      reason: reason.slice(0, 200),
      fallback: clipId === FALLBACK_ID,
      layer,
      latency_ms: Math.round((now() - t0) * 100) / 100,
      tokens,
      cost_usd: cost,
    };
  }

  function scoreClips(q) {
    const padded = " " + q;
    const scores = [];
    clips.forEach(({ clip, kw }, order) => {
      let s = 0;
      for (const [k, w] of kw) if (k && padded.includes(" " + k)) s += w;
      if (s) scores.push({ s, id: clip.clip_id, order });
    });
    return scores.sort((a, b) => b.s - a.s || a.order - b.order);
  }

  async function askSelector(selector, query) {
    try {
      const ans = await selector(query, menu);
      if (!ans || typeof ans !== "object") return { err: "LLM cevabı sözleşmeye uymuyor", tokens: 0, cost: 0 };
      const cid = ans.clip_id;
      const tokens = Number(ans.tokens) || 0;
      const cost = Number(ans.cost_usd) || 0;
      if (typeof cid === "string" && byId[cid]) return { cid, tokens, cost };
      return { err: `LLM katalog dışı/geçersiz clip_id verdi (${JSON.stringify(String(cid)).slice(0, 32)})`, tokens, cost };
    } catch (e) {
      return { err: `LLM hatası: ${e?.name || "Error"}`, tokens: 0, cost: 0 };
    }
  }

  // Aşama 1. LLM'e sorulması gerekiyorsa { needsLLM: true } ile birlikte deterministik sonucu döner.
  function decide(query) {
    const t0 = now();
    const q = normalize(query);
    const blocked = guard(q, query);
    if (blocked) return { out: result(FALLBACK_ID, 1.0, blocked, "guard", t0) };

    const found = analyzeFrame(q);
    if (found?.clip_id) return { out: result(found.clip_id, 0.99, found.reason, "frame", t0), frame: found };
    const note = found ? ` ${found.reason}` : "";

    const scores = scoreClips(q);
    if (scores.length && scores[0].s >= MIN_SCORE) {
      const top = scores[0].s;
      const second = scores[1]?.s ?? 0;
      const conf = Math.min(0.99, 0.5 + (0.3 * (top - second)) / top + 0.02 * Math.min(top, 10));
      return { out: result(scores[0].id, conf, `Anahtar kelime skoru ${top} (ikinci ${second}).${note}`, "keyword", t0), frame: found };
    }
    const reason = scores.length
      ? `En iyi aday ${scores[0].id} yalnızca ${scores[0].s} puan (eşik ${MIN_SCORE}); güvenli fallback.`
      : "Konu dışı veya belirsiz soru; güvenli fallback.";
    return { out: result(FALLBACK_ID, 0.5, reason + note, "fallback", t0), frame: found, needsLLM: true, note, t0 };
  }

  // Tam zincir (Python route() ile aynı). selector yoksa Aşama 1 sonucu döner.
  async function route(query, { selector } = {}) {
    const d = decide(query);
    if (!d.needsLLM || !selector) return d.out;
    const { cid, tokens, cost, err } = await askSelector(selector, query);
    if (cid && cid !== FALLBACK_ID)
      return result(cid, 0.6, `Anahtar kelime eşiği aşılmadı; LLM katalogdan seçti.${d.note}`, "llm", d.t0, tokens, cost);
    return result(FALLBACK_ID, 0.5, `${err || "LLM de uygun klip bulamadı"}; güvenli fallback.${d.note}`, "fallback", d.t0, tokens, cost);
  }

  // Oynatılacak kayıt: daima catalog.json kaydının kendisi.
  function resolve(decision) {
    const c = byId[decision.clip_id];
    if (!c) throw new Error(`katalogda yok: ${decision.clip_id}`);
    return c;
  }

  return { route, decide, resolve, menu, FALLBACK_ID, clips: catalogData.clips };
}
