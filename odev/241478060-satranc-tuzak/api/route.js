// Vercel sunucu ucu: POST /api/route {q} → JSON sözleşmesi (SPEC §4).
// API anahtarı yalnızca burada, process.env içinde okunur; istemciye hiçbir zaman gitmez.
"use strict";

const { decide } = require("../src/decide.js");
const { makeSelector } = require("../src/select_llm.js");

const DEFAULT_PER_MINUTE = 20;  // IP başına dakikalık istek
const DEFAULT_LLM_DAILY_CAP = 40; // OpenRouter ücretsiz katmanı günde ~50 istek; payı bırak

function send(res, status, obj) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(obj));
}

function readQuery(body) {
  let b = body;
  if (typeof b === "string") {
    try { b = JSON.parse(b); } catch (_) { return ""; }
  }
  return b && typeof b.q === "string" ? b.q : "";
}

function clientIp(req) {
  const fwd = req.headers && req.headers["x-forwarded-for"];
  return String(fwd || (req.socket && req.socket.remoteAddress) || "?").split(",")[0].trim();
}

// deps: { catalog, selectClip?, env?, fetchImpl?, perMinute?, llmDailyCap?, timeoutMs? }
// Sayaçlar sunucu örneğinin belleğindedir: Vercel örneği soğuyunca sıfırlanır (README "Bilinen sınırlar").
function createHandler(deps) {
  const env = deps.env || {};
  const selectClip = deps.selectClip || makeSelector({ key: env.OPENROUTER_API_KEY, model: env.OPENROUTER_MODEL || undefined, fetchImpl: deps.fetchImpl });
  const perMinute = deps.perMinute || DEFAULT_PER_MINUTE;
  const cap = deps.llmDailyCap || Number(env.LLM_DAILY_CAP) || DEFAULT_LLM_DAILY_CAP;
  const hits = new Map(); // ip → [zaman damgaları]
  let day = "", llmCalls = 0;

  function limited(ip) {
    const now = Date.now();
    const recent = (hits.get(ip) || []).filter((t) => now - t < 60000);
    recent.push(now);
    hits.set(ip, recent);
    if (hits.size > 5000) hits.clear();
    return recent.length > perMinute;
  }

  // Kota dolunca seçici yerine hata fırlatan bir sarmalayıcı verilir: decide() bunu güvenli fallback'e çevirir.
  function budgetedSelector() {
    if (!selectClip) return undefined;
    return async (query, menu) => {
      const today = new Date().toISOString().slice(0, 10);
      if (today !== day) { day = today; llmCalls = 0; }
      if (llmCalls >= cap) throw new Error("günlük LLM kotası doldu");
      llmCalls++;
      return selectClip(query, menu);
    };
  }

  return async function handler(req, res) {
    if (req.method !== "POST") { res.setHeader("Allow", "POST"); return send(res, 405, { error: "Yalnızca POST" }); }
    if (limited(clientIp(req))) return send(res, 429, { error: "Çok fazla istek; bir dakika sonra tekrar dene." });
    const out = await decide(readQuery(req.body), { catalog: deps.catalog, selectClip: budgetedSelector(), timeoutMs: deps.timeoutMs });
    return send(res, 200, out);
  };
}

let defaultHandler = null;
module.exports = function route(req, res) {
  if (!defaultHandler) defaultHandler = createHandler({ catalog: require("../catalog.json"), env: process.env });
  return defaultHandler(req, res);
};
module.exports.createHandler = createHandler;
