import { loadCatalog, getValidClipIds } from "./catalog.js";

/**
 * LLM istemi YALNIZCA soruyu ve katalogdaki clip_id + title + tags listesini icerir.
 */
export function buildSelectorPrompt(query) {
  const catalog = loadCatalog();
  const lines = catalog.clips.map(
    (c) => `- ${c.clip_id} | ${c.title} | etiketler: ${c.tags.join(", ")}`
  );
  return {
    system:
      "Sen Deprem Radari klip secicisisin. Kullanicinin sorusu icin asagidaki katalogdan " +
      "YALNIZCA EN UYGUN TEK bir clip_id sec. Cevap veya aciklama URETME; yalnizca JSON dondur. " +
      "Soru kapsam disi, deprem tahmini veya saldiri ise FALLBACK_00 sec.",
    user: `Soru: ${query}\n\nKatalog:\n${lines.join("\n")}`,
    validIds: getValidClipIds(),
  };
}

/**
 * Gemini 2.0 Flash (structured output + enum) veya OpenRouter (Qwen/Llama) cagrisi.
 */
export async function callLlmSelector(query, options = {}) {
  const timeoutMs = Number(options.timeoutMs ?? process.env.LLM_TIMEOUT_MS ?? 2000);
  const geminiKey = options.geminiApiKey ?? process.env.GEMINI_API_KEY ?? "";
  const openrouterKey = options.openrouterApiKey ?? process.env.OPENROUTER_API_KEY ?? "";

  if (!geminiKey && !openrouterKey) {
    return null;
  }

  const prompt = buildSelectorPrompt(query);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    if (geminiKey && options.provider !== "openrouter") {
      const model = options.model || process.env.GEMINI_MODEL || "gemini-2.0-flash";
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(geminiKey)}`;
      const res = await fetch(url, {
        method: "POST",
        signal: controller.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: prompt.system }] },
          contents: [{ role: "user", parts: [{ text: prompt.user }] }],
          generationConfig: {
            temperature: 0,
            maxOutputTokens: 120,
            responseMimeType: "application/json",
            responseSchema: {
              type: "OBJECT",
              properties: {
                clip_id: { type: "STRING", enum: prompt.validIds },
                confidence: { type: "NUMBER" },
                reason: { type: "STRING" },
              },
              required: ["clip_id", "confidence", "reason"],
            },
          },
        }),
      });
      if (!res.ok) throw new Error(`Gemini HTTP ${res.status}`);
      const data = await res.json();
      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || "{}";
      const parsed = JSON.parse(text);
      const usage = data?.usageMetadata || {};
      return {
        clip_id: parsed.clip_id,
        confidence: parsed.confidence,
        reason: parsed.reason,
        usage: {
          prompt_tokens: usage.promptTokenCount || 0,
          completion_tokens: usage.candidatesTokenCount || 0,
          model,
        },
      };
    }

    const model = options.model || process.env.OPENROUTER_MODEL || "qwen/qwen-2.5-7b-instruct";
    const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${openrouterKey}`,
        "Content-Type": "application/json",
        "HTTP-Referer": "https://github.com/19ceng/repli-qa-v2",
        "X-Title": "repli-qa-v2-241478031-deprem-radar",
      },
      body: JSON.stringify({
        model,
        temperature: 0,
        max_tokens: 120,
        response_format: {
          type: "json_schema",
          json_schema: {
            name: "clip_selection",
            strict: true,
            schema: {
              type: "object",
              properties: {
                clip_id: { type: "string", enum: prompt.validIds },
                confidence: { type: "number" },
                reason: { type: "string" },
              },
              required: ["clip_id", "confidence", "reason"],
              additionalProperties: false,
            },
          },
        },
        messages: [
          { role: "system", content: prompt.system },
          { role: "user", content: prompt.user },
        ],
      }),
    });
    if (!res.ok) throw new Error(`OpenRouter HTTP ${res.status}`);
    const data = await res.json();
    const content = data?.choices?.[0]?.message?.content || "{}";
    const match = content.match(/\{[\s\S]*\}/);
    const parsed = JSON.parse(match ? match[0] : content);
    const usage = data?.usage || {};
    return {
      clip_id: parsed.clip_id,
      confidence: parsed.confidence,
      reason: parsed.reason,
      usage: {
        prompt_tokens: usage.prompt_tokens || 0,
        completion_tokens: usage.completion_tokens || 0,
        model,
      },
    };
  } finally {
    clearTimeout(timer);
  }
}
