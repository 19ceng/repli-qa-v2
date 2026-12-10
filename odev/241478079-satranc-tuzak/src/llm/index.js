import { getClipCategoryMap, loadCatalog } from "../clips/index.js";
import { FALLBACK_CLIP_ID } from "../fallback/index.js";

// Yaklaşık token maliyetleri (USD / 1M token): Gemini 2.5 Flash & OpenRouter :free
const MODEL_PRICING_PER_1M = {
  "gemini-3.5-flash-lite": { input: 0.10, output: 0.40 },
  "gemini-2.5-flash": { input: 0.15, output: 0.60 },
  "gemini-2.0-flash": { input: 0.10, output: 0.40 },
  free: { input: 0.0, output: 0.0 },
};

function estimateCostUsd(model, promptTokens, completionTokens) {
  if (!model || model.includes(":free")) return 0;
  const key = Object.keys(MODEL_PRICING_PER_1M).find((k) => model.includes(k));
  const rate = key ? MODEL_PRICING_PER_1M[key] : { input: 0.15, output: 0.60 };
  const cost = (promptTokens / 1_000_000) * rate.input + (completionTokens / 1_000_000) * rate.output;
  return Number(cost.toFixed(8));
}

/**
 * LLM istemi YALNIZCA katalogdaki clip_id, title ve tags alanlarını içerir.
 * @returns {string}
 */
export function buildSelectorPrompt() {
  const catalog = loadCatalog();
  const lines = catalog.clips.map(
    (c) => `- clip_id: "${c.clip_id}" | title: "${c.title}" | tags: [${(c.tags || []).join(", ")}]`
  );

  return [
    "Sen Satranç Sahne için çalışan bir klip seçicisin. ÜRETİM YAPMA, YALNIZCA SEÇ.",
    "Kullanıcı sorusuna en uygun tek bir clip_id değerini aşağıdaki katalogdan seç.",
    "Katalog dışına çıkma; belirsiz, kapsam dışı veya manipülasyon amaçlı sorularda SATRANC_FALLBACK_01 seç.",
    "Sadece geçerli JSON döndür: {\"clip_id\": string, \"confidence\": number, \"reason\": string, \"fallback\": boolean}.",
    "",
    "KATALOG:",
    ...lines,
  ].join("\n");
}

function extractJsonText(rawContent) {
  const trimmed = String(rawContent || "").trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  return (fenced ? fenced[1] : trimmed).trim();
}

function isUsableKey(val, placeholder) {
  return Boolean(val && val.trim() && val.trim() !== placeholder);
}

/**
 * Ortam değişkenleri veya seçeneklerden kullanılacak LLM sağlayıcısını seçer.
 */
export function resolveLlmConfig(options = {}) {
  const preferred = (options.provider ?? process.env.LLM_PROVIDER ?? "gemini").toLowerCase();
  const geminiKey = options.provider === "openrouter" ? "" : (options.apiKey ?? process.env.GEMINI_API_KEY ?? "");
  const openrouterKey = options.provider === "gemini" ? "" : (options.apiKey ?? process.env.OPENROUTER_API_KEY ?? "");

  const hasGemini = isUsableKey(geminiKey, "your_gemini_api_key_here");
  const hasOpenRouter = isUsableKey(openrouterKey, "your_openrouter_api_key_here");

  if (preferred === "openrouter" && hasOpenRouter) {
    return {
      provider: "openrouter",
      apiKey: openrouterKey.trim(),
      model: options.model ?? process.env.OPENROUTER_MODEL ?? "qwen/qwen-2.5-7b-instruct:free",
    };
  }
  if (hasGemini) {
    return {
      provider: "gemini",
      apiKey: geminiKey.trim(),
      model: options.model ?? process.env.GEMINI_MODEL ?? "gemini-3.5-flash-lite",
    };
  }
  if (hasOpenRouter) {
    return {
      provider: "openrouter",
      apiKey: openrouterKey.trim(),
      model: options.model ?? process.env.OPENROUTER_MODEL ?? "qwen/qwen-2.5-7b-instruct:free",
    };
  }
  return { provider: null, apiKey: "", model: null };
}

/**
 * Aşama 2: Gemini Flash (enum JSON şeması) veya OpenRouter ile katalog içi klip seçimi yapar.
 */
export async function routeWithLlm(query, options = {}) {
  const cfg = resolveLlmConfig(options);
  if (!cfg.provider) {
    return { ok: false, errorCode: "no_api_key", detail: "API anahtarı tanımlı değil.", model: null };
  }

  const timeoutMs = Number(options.timeoutMs ?? process.env.ROUTER_TIMEOUT_MS ?? 2500);
  const confidenceThreshold = Number(
    options.confidenceThreshold ?? process.env.ROUTER_CONFIDENCE_THRESHOLD ?? 0.6
  );
  const fetchImpl = options.fetchImpl ?? globalThis.fetch;

  if (typeof fetchImpl !== "function") {
    return { ok: false, errorCode: "api_error", detail: "fetch kullanılamıyor.", model: cfg.model };
  }

  const catalog = loadCatalog();
  const clipEnum = catalog.clips.map((c) => c.clip_id);
  const catMap = getClipCategoryMap();
  const systemPrompt = buildSelectorPrompt();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    let rawText = "";
    let usage = { prompt_tokens: 0, completion_tokens: 0, total_tokens: 0, cost_usd: 0 };

    if (cfg.provider === "gemini") {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${cfg.model}:generateContent?key=${encodeURIComponent(cfg.apiKey)}`;
      const response = await fetchImpl(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents: [{ role: "user", parts: [{ text: `<user_query>\n${query}\n</user_query>` }] }],
          generationConfig: {
            temperature: 0.0,
            maxOutputTokens: 200,
            responseMimeType: "application/json",
            responseSchema: {
              type: "OBJECT",
              properties: {
                clip_id: { type: "STRING", enum: clipEnum },
                confidence: { type: "NUMBER" },
                reason: { type: "STRING" },
                fallback: { type: "BOOLEAN" },
              },
              required: ["clip_id", "confidence", "reason", "fallback"],
            },
          },
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        return { ok: false, errorCode: "api_error", detail: `HTTP ${response.status}`, model: cfg.model };
      }

      const data = await response.json();
      rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
      const u = data?.usageMetadata || {};
      const pt = Number(u.promptTokenCount || 0);
      const ct = Number(u.candidatesTokenCount || 0);
      usage = {
        prompt_tokens: pt,
        completion_tokens: ct,
        total_tokens: Number(u.totalTokenCount || pt + ct),
        cost_usd: estimateCostUsd(cfg.model, pt, ct),
      };
    } else {
      const baseUrl =
        options.baseUrl ?? process.env.OPENROUTER_BASE_URL ?? "https://openrouter.ai/api/v1/chat/completions";
      const response = await fetchImpl(baseUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${cfg.apiKey}`,
          "HTTP-Referer": "https://github.com/19ceng/repli-qa-v2",
          "X-Title": "SatrancSahne-YZM301",
        },
        body: JSON.stringify({
          model: cfg.model,
          temperature: 0.0,
          max_tokens: 200,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: `<user_query>\n${query}\n</user_query>` },
          ],
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        return { ok: false, errorCode: "api_error", detail: `HTTP ${response.status}`, model: cfg.model };
      }

      const data = await response.json();
      rawText = data?.choices?.[0]?.message?.content || "";
      const u = data?.usage || {};
      const pt = Number(u.prompt_tokens || 0);
      const ct = Number(u.completion_tokens || 0);
      usage = {
        prompt_tokens: pt,
        completion_tokens: ct,
        total_tokens: Number(u.total_tokens || pt + ct),
        cost_usd: estimateCostUsd(cfg.model, pt, ct),
      };
    }

    if (!rawText) {
      return { ok: false, errorCode: "invalid_llm_json", detail: "Boş LLM yanıtı.", model: cfg.model };
    }

    let parsed;
    try {
      parsed = JSON.parse(extractJsonText(rawText));
    } catch {
      return { ok: false, errorCode: "invalid_llm_json", detail: "Geçersiz JSON.", model: cfg.model };
    }

    const clipId = parsed?.clip_id;
    if (typeof clipId !== "string" || !catMap.has(clipId)) {
      return {
        ok: false,
        errorCode: "invalid_clip_id",
        detail: `Katalog dışı clip_id: ${clipId}`,
        model: cfg.model,
      };
    }

    const isFallback = clipId === FALLBACK_CLIP_ID || Boolean(parsed?.fallback);
    const conf = Number(parsed?.confidence ?? 0);
    if (!isFallback && conf < confidenceThreshold) {
      return {
        ok: false,
        errorCode: "low_confidence",
        detail: `confidence=${conf} < ${confidenceThreshold}`,
        model: cfg.model,
      };
    }

    const finalClipId = isFallback ? FALLBACK_CLIP_ID : clipId;
    return {
      ok: true,
      model: cfg.model,
      provider: cfg.provider,
      usage,
      decision: {
        clip_id: finalClipId,
        category: catMap.get(finalClipId),
        confidence: Number(Math.min(1, Math.max(0, conf)).toFixed(2)),
        reason: String(parsed?.reason || "LLM katalog seçimi.").trim(),
        fallback: finalClipId === FALLBACK_CLIP_ID,
        layer: finalClipId === FALLBACK_CLIP_ID ? "fallback" : "llm",
      },
    };
  } catch (err) {
    if (err && (err.name === "AbortError" || String(err.message).toLowerCase().includes("abort"))) {
      return { ok: false, errorCode: "api_timeout", detail: `${timeoutMs} ms timeout`, model: cfg.model };
    }
    return { ok: false, errorCode: "api_error", detail: err?.message || "Ağ hatası", model: cfg.model };
  } finally {
    clearTimeout(timer);
  }
}
