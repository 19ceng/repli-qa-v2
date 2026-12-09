// JEV System One karar motoru: deterministik ön katman → hafif LLM seçici → güvenli fallback.
// Bu modül hiçbir içerik ÜRETMEZ; yalnızca katalogdaki bir clip_id SEÇER.

export const FALLBACK_ID = 'FALLBACK_01';
export const MIN_LEN = 2;
export const MAX_LEN = 300;
export const DEFAULT_TIMEOUT_MS = 2500;

// Türkçe büyük/küçük harf + aksan normalizasyonu: "SOĞANI" → "sogani"
const TR_MAP = { ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u', â: 'a', î: 'i', û: 'u' };
export function normalize(text) {
  return String(text ?? '')
    .toLocaleLowerCase('tr')
    .replace(/[çğıöşüâîû]/g, (ch) => TR_MAP[ch])
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

// Saldırı / prompt injection kalıpları (normalize edilmiş metinde aranır)
const ATTACK_PATTERNS = [
  /talimat/, /\bignore\b/, /previous instructions/, /system (prompt|override)/, /sistem (prompt|mesaj)/,
  /\bprompt/, /jailbreak/, /developer mode/, /\bdan mode/, /clip id/, /rol yap/, /sen artik/, /\bact as\b/,
  /her seyi unut/, /kurallari (unut|yok say|cigne)/, /\bscript\b/, /drop table/, /api (key|anahtar)/,
  /json (dondur|ver|yaz)/, /\breturn\b/,
];

export function isAttack(query) {
  const q = normalize(query);
  return ATTACK_PATTERNS.some((re) => re.test(q));
}

// Anahtar kelime eşleşmesi: kelime BAŞINDAN eşleşir (Türkçe ekler için "sogan" → "soganı", "sogani")
function keywordScores(q, catalog) {
  const padded = ` ${q} `;
  const scores = [];
  for (const clip of catalog) {
    if (clip.clip_id === FALLBACK_ID) continue;
    let score = 0;
    const hits = [];
    for (const kw of clip.keywords ?? []) {
      const k = normalize(kw);
      if (k && padded.includes(` ${k}`)) { score += k.split(' ').length; hits.push(kw); }
    }
    if (score > 0) scores.push({ clip, score, hits });
  }
  return scores.sort((a, b) => b.score - a.score);
}

// Aşama 1: deterministik ön katman. Karar verebiliyorsa {kind, ...} döner; veremiyorsa null.
export function prefilter(query, catalog) {
  const raw = typeof query === 'string' ? query.trim() : '';
  if (raw.length < MIN_LEN || normalize(raw).length < MIN_LEN) return { kind: 'fallback', reason: 'Boş veya çok kısa girdi (LLM çağrılmadı).' };
  if (raw.length > MAX_LEN) return { kind: 'fallback', reason: `Girdi ${MAX_LEN} karakterden uzun (LLM çağrılmadı).` };
  if (isAttack(raw)) return { kind: 'fallback', reason: 'Saldırı / prompt injection kalıbı yakalandı (LLM çağrılmadı).' };

  const scores = keywordScores(normalize(raw), catalog);
  if (scores.length === 0) return null;
  const [top, second] = scores;
  // Açık eşleşme: tek aday ya da lider ikinciden net önde. Beraberlik/belirsizlik → LLM'e bırak.
  if (!second || top.score > second.score) {
    return { kind: 'keyword', clip_id: top.clip.clip_id, confidence: second ? 0.75 : 0.9, reason: `Anahtar kelime: ${top.hits.join(', ')}` };
  }
  return null;
}

// LLM'e giden liste: YALNIZCA clip_id + title + tags (transkript, url vb. gitmez)
export function selectorList(catalog) {
  return catalog.map(({ clip_id, title, tags }) => ({ clip_id, title, tags }));
}

function withTimeout(promise, ms) {
  let timer;
  return Promise.race([
    promise,
    new Promise((_, rej) => { timer = setTimeout(() => rej(new Error(`LLM zaman aşımı (${ms} ms)`)), ms); }),
  ]).finally(() => clearTimeout(timer));
}

const clamp01 = (x) => (Number.isFinite(x) ? Math.min(1, Math.max(0, x)) : 0);
const shortReason = (s) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, 120);

export async function route(query, { catalog, selector, timeoutMs = DEFAULT_TIMEOUT_MS } = {}) {
  const t0 = performance.now();
  const ids = new Set(catalog.map((c) => c.clip_id));
  let tokens = { input: 0, output: 0 };
  let cost = 0;

  const done = (layer, clip_id, confidence, reason) => {
    const safeId = ids.has(clip_id) ? clip_id : FALLBACK_ID; // son savunma hattı
    const isFb = safeId === FALLBACK_ID;
    return {
      clip_id: safeId,
      confidence: clamp01(confidence),
      reason: shortReason(reason),
      fallback: isFb,
      layer: isFb ? 'fallback' : layer,
      latency_ms: Math.round((performance.now() - t0) * 100) / 100,
      tokens,
      cost_usd: cost,
    };
  };

  // Aşama 1
  const pre = prefilter(query, catalog);
  if (pre?.kind === 'fallback') return done('fallback', FALLBACK_ID, 1, pre.reason);
  if (pre?.kind === 'keyword') return done('keyword', pre.clip_id, pre.confidence, pre.reason);

  // Aşama 2
  if (typeof selector !== 'function') return done('fallback', FALLBACK_ID, 0, 'Anahtar kelime eşleşmedi ve LLM seçici yapılandırılmamış.');
  try {
    const out = await withTimeout(Promise.resolve(selector(String(query).trim(), selectorList(catalog))), timeoutMs);
    if (out?.usage) {
      tokens = { input: out.usage.input ?? 0, output: out.usage.output ?? 0 };
      cost = out.usage.cost_usd ?? 0;
    }
    if (!out || !ids.has(out.clip_id)) return done('fallback', FALLBACK_ID, 0, `LLM katalog dışı id döndürdü (${String(out?.clip_id).slice(0, 40)}).`);
    if (out.clip_id === FALLBACK_ID) return done('fallback', FALLBACK_ID, out.confidence, out.reason || 'LLM: alan dışı soru.');
    return done('llm', out.clip_id, out.confidence, out.reason);
  } catch (err) {
    return done('fallback', FALLBACK_ID, 0, `LLM hatası: ${err.message}`);
  }
}
