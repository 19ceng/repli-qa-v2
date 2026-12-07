import { buildInstructions } from "./prompt.js";

export const PROVIDER_NAME = "openrouter";

/**
 * OpenRouter (Qwen/Llama ucretsiz model havuzu) ile katalogdan tek bir
 * clip_id secer. Yapilandirilmis cikti garantisi Gemini'dekiyle ayni guclukte
 * degil; bu yuzden model "sadece JSON" doner, cevap JSON.parse ile ayristirilir
 * ve gecersizse cagiran taraf (router/validate) guvenli fallback'e duser.
 */
export async function selectWithOpenRouter(query, catalog, { fetchImpl = fetch } = {}) {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) throw new Error("OPENROUTER_API_KEY tanimli degil");

  const model = process.env.OPENROUTER_MODEL || "qwen/qwen-2.5-7b-instruct:free";

  const res = await fetchImpl("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0,
      response_format: { type: "json_object" },
      messages: [{ role: "user", content: buildInstructions(query, catalog) }],
    }),
  });
  if (!res.ok) throw new Error(`OpenRouter API hatasi: HTTP ${res.status}`);

  const data = await res.json();
  const text = data?.choices?.[0]?.message?.content;
  if (!text) throw new Error("OpenRouter bos/gecersiz yanit dondurdu");

  const jsonMatch = text.match(/\{[\s\S]*\}/);
  if (!jsonMatch) throw new Error("OpenRouter yaniti JSON icermiyor");
  return JSON.parse(jsonMatch[0]);
}
