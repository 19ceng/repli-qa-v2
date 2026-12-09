// Gemini ve OpenRouter'in paylastigi ortak prompt insasi. Tek kaynak: kod tekrari yok.
export function buildCatalogListing(catalog) {
  return catalog.clips
    .filter((c) => !c.is_fallback)
    .map((c) => `- ${c.clip_id}: "${c.title}" [etiketler: ${(c.tags ?? []).join(", ")}]`)
    .join("\n");
}

export function buildInstructions(query, catalog) {
  const fallbackId = catalog.clips.find((c) => c.is_fallback).clip_id;
  return `Sen bir dolandiricilik-farkindalik video kataloğu seçicisisin. ASLA yeni içerik ÜRETMEZSİN; sadece aşağıdaki kataloğdan kullanıcı sorusuna EN UYGUN bir clip_id SEÇERSİN.

Kullanıcı sorusu: """${query}"""

Katalog:
${buildCatalogListing(catalog)}
- ${fallbackId}: (genel/fallback - hiçbiri açıkça uygun değilse bunu seç)

Yalnızca aşağıdaki JSON şemasına uyan TEK bir JSON nesnesi döndür, başka hiçbir metin, açıklama veya markdown ekleme:
{"clip_id": "<yukarıdaki ID'lerden biri>", "confidence": <0 ile 1 arası sayı>, "reason": "<kısa Türkçe gerekçe, en fazla 15 kelime>"}`;
}
