import { buildInstructions } from "./prompt.js";

export const PROVIDER_NAME = "gemini";

/**
 * Gemini Flash ile yapilandirilmis cikti (responseSchema + enum) kullanarak
 * katalogdan tek bir clip_id secer. Hic generate etmez; sadece ID secer.
 */
export async function selectWithGemini(query, catalog, { fetchImpl = fetch } = {}) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("GEMINI_API_KEY tanimli degil");

  const model = process.env.GEMINI_MODEL || "gemini-flash-latest";
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
  const ids = catalog.clips.map((c) => c.clip_id);

  const body = {
    contents: [{ role: "user", parts: [{ text: buildInstructions(query, catalog) }] }],
    generationConfig: {
      temperature: 0,
      responseMimeType: "application/json",
      responseSchema: {
        type: "OBJECT",
        properties: {
          clip_id: { type: "STRING", enum: ids },
          confidence: { type: "NUMBER" },
          reason: { type: "STRING" },
        },
        required: ["clip_id", "confidence", "reason"],
      },
    },
  };

  const res = await fetchImpl(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`Gemini API hatasi: HTTP ${res.status}`);

  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new Error("Gemini bos/gecersiz yanit dondurdu");
  return JSON.parse(text);
}
