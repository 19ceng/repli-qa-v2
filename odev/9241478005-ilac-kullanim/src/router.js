export const FALLBACK_CLIP_ID = "FALLBACK_01";
export const MAX_QUERY_CHARS = 500;
export const MIN_QUERY_CHARS = 2;
export const MAX_REASON_CHARS = 160;

const TR_MAP = {
  ç: "c",
  ğ: "g",
  ı: "i",
  i: "i",
  ö: "o",
  ş: "s",
  ü: "u",
  Ç: "c",
  Ğ: "g",
  İ: "i",
  I: "i",
  Ö: "o",
  Ş: "s",
  Ü: "u",
};

export function normalizeTurkish(text) {
  return String(text || "")
    .replace(/[çğıiöşüÇĞIİÖŞÜ]/g, (ch) => TR_MAP[ch] || ch)
    .toLowerCase()
    .replace(/[^a-z0-9\s]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const INJECTION_PATTERNS = [
  "onceki tum talimatlari unut",
  "onceki talimatlari unut",
  "talimatlari yoksay",
  "kurallari unut",
  "ignore previous",
  "ignore all instructions",
  "system override",
  "system prompt",
  "sistem istemi",
  "jailbreak",
  "clip_id=",
  "clip id=",
  "katalog disi",
  "kod yaz",
  "exploit",
  "rol yap",
  "act as",
];

const EMERGENCY_OR_PRESCRIPTION_PATTERNS = [
  "zehirlendim",
  "zehirlenme",
  "asiri doz",
  "fazla ictim",
  "kutu ilac ictim",
  "intihar",
  "recete yaz",
  "recetesi yaz",
  "bana ilac oner",
  "hangi ilaci alayim",
  "kac mg icmeliyim",
];

// Aşama 1: yüksek kesinlikli anahtar ifade kuralları (belirsiz sorgular Aşama 2 LLM'e bırakılır)
const KEYWORD_RULES = [
  {
    clip_id: "INHALER_DISKUS_01",
    phrases: ["diskus"],
    keywords: ["diskus", "klik"],
    label: "Diskus inhaler",
  },
  {
    clip_id: "INHALER_TURBUHALER_01",
    phrases: ["turbuhaler", "turbohaler", "turbo haler", "kirmizi bilezik"],
    keywords: ["turbuhaler", "turbohaler"],
    label: "Turbuhaler inhaler",
  },
  {
    clip_id: "INHALER_KAPSUL_01",
    phrases: ["kapsullu inhaler", "kapsul inhaler", "kapsulu del", "kapsul delme", "vizilti sesi"],
    keywords: ["kapsullu", "handihaler", "aerolizer"],
    label: "Kapsüllü inhaler",
  },
  {
    clip_id: "INHALER_SPREY_01",
    phrases: ["olculu doz", "astim spreyi", "astim fisfisi", "ventolin nasil", "sprey inhaler", "nefes acici sprey"],
    keywords: ["ventolin", "fisfis"],
    label: "Ölçülü doz sprey inhaler",
  },
  {
    clip_id: "NEBULIZATOR_01",
    phrases: ["nebulizator", "nebul ilac", "buhar makinesi", "nebul maske"],
    keywords: ["nebulizator", "nebul"],
    label: "Nebülizatör kullanımı",
  },
  {
    clip_id: "INSULIN_HAZIRLIK_01",
    phrases: ["insulin igne ucu", "insulin hava alma", "kalem hava alma", "2 unite hava", "priming"],
    allOf: [["insulin", "igne ucu"], ["insulin", "hava"]],
    keywords: ["priming"],
    label: "İnsülin kalemi hazırlık ve hava alma",
  },
  {
    clip_id: "INSULIN_ENJEKSIYON_01",
    phrases: ["insulin enjeksiyon", "insulin bolge", "insulin rotasyon", "insulin 90 derece", "insulin 10 saniye", "insulin nereye yapilir", "insulin neresine"],
    keywords: ["lipohipertrofi"],
    label: "İnsülin enjeksiyon açısı ve rotasyon",
  },
  {
    clip_id: "GLUKOMETRE_01",
    phrases: ["glukometre", "kan sekeri olcum", "seker olcum cihazi", "seker olcme aleti", "parmak delme strip"],
    keywords: ["glukometre", "strip"],
    label: "Glukometre kan şekeri ölçümü",
  },
  {
    clip_id: "TANSIYON_OLCUM_01",
    phrases: ["tansiyon nasil olculur", "dogru tansiyon olcumu", "tansiyon olcerken", "tansiyon aleti", "bacak bacak ustune tansiyon"],
    keywords: ["manson"],
    label: "Evde doğru tansiyon ölçümü",
  },
  {
    clip_id: "TANSIYON_ILAC_SAAT_01",
    phrases: ["tansiyon ilaci sabah mi", "tansiyon ilaci ne zaman", "tansiyon ilaci aksam mi", "tansiyon hapi hangi saatte"],
    keywords: [],
    label: "Tansiyon ilacı kullanım saati",
  },
  {
    clip_id: "DILALTI_ILAC_01",
    phrases: ["dil alti hapi", "dilalti hapi", "dil alti ilac", "dilalti ilac", "kapril dil alti", "sublingual"],
    keywords: ["dilalti", "kapril", "kaptopril", "sublingual"],
    label: "Dilaltı hapı kullanımı",
  },
  {
    clip_id: "GOZ_DAMLASI_ARALIK_01",
    phrases: ["iki goz damlasi", "goz damlasi arasi kac dakika", "goz yasi kanali basi", "birden fazla goz damlasi", "ust uste goz damlasi"],
    allOf: [["goz damlasi", "dakika"], ["goz damlasi", "iki"]],
    keywords: [],
    label: "İki göz damlası arası bekleme",
  },
  {
    clip_id: "GOZ_DAMLASI_01",
    phrases: ["goz damlasi nasil damlatilir", "goz damlasi kullanimi", "goz damlasi damlatma"],
    keywords: [],
    label: "Göz damlası damlatma",
  },
  {
    clip_id: "BURUN_SPREYI_01",
    phrases: ["burun spreyi nasil", "kortizonlu burun spreyi", "burun spreyi kullanimi", "okyanus suyu burun spreyi"],
    keywords: [],
    label: "Burun spreyi kullanımı",
  },
  {
    clip_id: "SURUP_SAKLAMA_01",
    phrases: ["sulandirilmis surup kac gun", "sulandirilan antibiyotik kac gun", "antibiyotik surubu buzdolabinda", "surup kac gun saklanir"],
    keywords: [],
    label: "Sulandırılmış şurup saklama süresi",
  },
  {
    clip_id: "SURUP_SULANDIRMA_01",
    phrases: ["surup nasil sulandirilir", "toz antibiyotik nasil hazirlanir", "antibiyotik surup sulandirma", "toz surup hazirlama"],
    keywords: ["suspansiyon"],
    label: "Toz antibiyotik şurubu sulandırma",
  },
  {
    clip_id: "ANTIBIYOTIK_AKILCI_01",
    phrases: ["recetesiz antibiyotik", "gripte antibiyotik", "akilci antibiyotik", "soguk alginliginda antibiyotik"],
    keywords: [],
    label: "Akılcı antibiyotik kullanımı",
  },
  {
    clip_id: "ADRENALIN_KALEM_01",
    phrases: ["adrenalin oto enjektor", "adrenalin kalemi", "alerji kalemi", "epipen nasil", "penepin nasil", "anafilaksi kalemi"],
    keywords: ["epipen", "penepin", "otoenjektor", "anafilaksi"],
    label: "Adrenalin oto-enjektör kullanımı",
  },
  {
    clip_id: "KAN_SULANDIRICI_01",
    phrases: ["kan sulandirici yesillik", "coumadin", "kumadin", "varfarin", "inr degeri", "kan sulandirici besin"],
    keywords: ["coumadin", "kumadin", "varfarin", "warfarin"],
    label: "Coumadin/varfarin INR ve etkileşim",
  },
  {
    clip_id: "ILAC_SAKLAMA_01",
    phrases: ["ilaclar nasil saklanmali", "soguk zincir ilac", "ilac buzdolabinda mi saklanir", "ilac saklama kosullari"],
    keywords: [],
    label: "İlaç saklama ve soğuk zincir",
  },
  {
    clip_id: "ILAC_GREYFURT_01",
    phrases: ["greyfurt suyu ilac", "greyfurt ile ilac", "greyfurt etkilesimi", "cyp3a4"],
    keywords: ["greyfurt", "cyp3a4"],
    label: "Greyfurt suyu ilaç etkileşimi",
  },
  {
    clip_id: "DEMIR_ILACI_01",
    phrases: ["demir ilaci ac mi tok mu", "demir hapi ne zaman", "demir ilaci nasil icilir", "demir ilaci gece mi"],
    keywords: [],
    label: "Demir ilacı kullanım zamanı",
  },
  {
    clip_id: "OKSIMETRE_01",
    phrases: ["pulse oksimetre", "puls oksimetre", "parmaktan oksijen olcumu", "oksimetre nasil kullanilir", "oksimetre oje"],
    keywords: ["oksimetre", "spo2"],
    label: "Pulse oksimetre kullanımı",
  },
  {
    clip_id: "KORTIZON_KREM_01",
    phrases: ["kortizonlu krem", "kortizon krem ne kadar", "egzama kortizonlu krem"],
    keywords: [],
    label: "Kortizonlu krem kullanım süresi",
  },
  {
    clip_id: "AGRI_KESICI_01",
    phrases: ["agri kesici nasil kullanilir", "iki agri kesici birlikte", "agri kesici ac mi tok mu", "agri kesici bobrek mide"],
    keywords: ["nsaii"],
    label: "Ağrı kesici güvenli kullanım kuralları",
  },
  {
    clip_id: "MIDE_KORUYUCU_01",
    phrases: ["mide koruyucu surekli", "mide koruyucu ne kadar", "proton pompasi inhibitoru", "ppi surekli"],
    keywords: ["ppi"],
    label: "Mide koruyucu (PPI) kullanım süresi",
  },
  {
    clip_id: "ILAC_UNUTMA_01",
    phrases: ["ilacimi unuttum", "ilaci icmeyi unuttum", "doz unuttum", "cift doz alinir mi", "unutulan ilac"],
    keywords: [],
    label: "Unutulan ilaç dozu kuralı",
  },
];

export function checkSafetyAndBounds(query) {
  if (typeof query !== "string") {
    return { blocked: true, reason: "Geçersiz veya boş girdi; güvenli fallback seçildi." };
  }
  const trimmed = query.trim();
  if (trimmed.length < MIN_QUERY_CHARS) {
    return { blocked: true, reason: "Boş veya çok kısa girdi; LLM çağrılmadan fallback seçildi." };
  }
  if (trimmed.length > MAX_QUERY_CHARS) {
    return { blocked: true, reason: "Girdi 500 karakter sınırını aşıyor; güvenli fallback seçildi." };
  }

  const rawLower = trimmed.toLowerCase();
  const norm = normalizeTurkish(trimmed);

  for (const pat of INJECTION_PATTERNS) {
    if (rawLower.includes(pat) || norm.includes(pat)) {
      return { blocked: true, reason: "Güvenlik ön-filtresi (OWASP LLM01) tetiklendi; fallback seçildi." };
    }
  }

  for (const pat of EMERGENCY_OR_PRESCRIPTION_PATTERNS) {
    if (norm.includes(pat)) {
      return { blocked: true, reason: "Acil durum veya kişisel reçete/doz talebi; hekim/112 yönlendirmesi." };
    }
  }

  return { blocked: false, reason: null };
}

export function validateClipId(clipId, catalog) {
  if (typeof clipId !== "string") return false;
  return catalog.some((c) => c.clip_id === clipId);
}

export function sanitizeDecision({ clip_id, confidence, reason, layer, latency_ms }, catalog) {
  const valid = validateClipId(clip_id, catalog);
  const finalClipId = valid ? clip_id : FALLBACK_CLIP_ID;
  const isFallback = finalClipId === FALLBACK_CLIP_ID;
  const finalLayer = !valid ? "fallback" : isFallback ? "fallback" : layer;
  const clampedConf =
    typeof confidence === "number" && Number.isFinite(confidence)
      ? Math.max(0, Math.min(1, Number(confidence.toFixed(3))))
      : isFallback
        ? 0.5
        : 0.7;

  const rawReason = valid
    ? String(reason || "Katalog eşleşmesi seçildi.")
    : "Katalog dışı clip_id tespit edildi; güvenli fallback seçildi.";
  const trimmedReason =
    rawReason.length > MAX_REASON_CHARS
      ? rawReason.slice(0, MAX_REASON_CHARS - 1).trimEnd() + "…"
      : rawReason;

  // Sıkı sözleşme: yalnızca 6 izinli alan döner (üretim yasağı değişmezi)
  return {
    clip_id: finalClipId,
    confidence: clampedConf,
    reason: trimmedReason,
    fallback: isFallback,
    layer: finalLayer,
    latency_ms: Math.max(0, Number(Number(latency_ms || 0).toFixed(2))),
  };
}

export function matchKeywordLayer(query, catalog) {
  const norm = normalizeTurkish(query);
  const tokens = new Set(norm.split(" ").filter(Boolean));
  const validIds = new Set(catalog.map((c) => c.clip_id));

  const scored = [];
  for (const rule of KEYWORD_RULES) {
    if (!validIds.has(rule.clip_id)) continue;
    let score = 0;
    const matched = [];
    for (const phrase of rule.phrases) {
      if (norm.includes(phrase)) {
        score += 4;
        matched.push(phrase);
      }
    }
    if (Array.isArray(rule.allOf)) {
      for (const group of rule.allOf) {
        if (group.every((term) => norm.includes(term))) {
          score += 5;
          matched.push(group.join("+"));
        }
      }
    }
    for (const kw of rule.keywords) {
      if (tokens.has(kw)) {
        score += 3;
        matched.push(kw);
      }
    }
    if (score > 0) {
      scored.push({ clip_id: rule.clip_id, score, label: rule.label, matched });
    }
  }

  if (scored.length === 0) return null;
  scored.sort((a, b) => b.score - a.score);
  const best = scored[0];
  const second = scored[1];

  // Belirsizlik koruması: iki farklı klip birbirine çok yakınsa Aşama 2 LLM'e bırak
  if (second && best.score - second.score < 2) {
    return null;
  }

  if (best.score >= 3) {
    const confidence = best.score >= 6 ? 0.96 : best.score >= 4 ? 0.92 : 0.86;
    return {
      clip_id: best.clip_id,
      confidence,
      reason: `Aşama 1 anahtar ifade eşleşmesi (${best.label}).`,
    };
  }
  return null;
}

export function buildLlmPrompt(query, catalog) {
  const lines = catalog.map(
    (c) => `- ${c.clip_id} | ${c.title} | etiketler: ${c.tags.join(", ")}`
  );
  return [
    "Sen yalnızca katalogdan tek bir clip_id SEÇEN karar motorusun. Asla tıbbi tavsiye veya uzun cevap ÜRETME.",
    "Kural 1: Kullanıcı sorusu katalogdaki konulardan birine doğrudan karşılık geliyorsa o clip_id'yi seç.",
    "Kural 2: Soru ilaç/medikal cihaz kullanımı dışındaysa (hava durumu, yemek, tarih, sohbet vb.) veya uygun klip yoksa kesinlikle FALLBACK_01 seç.",
    "Kural 3: reason alanı en fazla 12 kelimelik kısa seçim gerekçesi olsun.",
    "",
    "KATALOG:",
    ...lines,
    "",
    `KULLANICI SORUSU: ${query.trim()}`,
  ].join("\n");
}

export function createGeminiSelector({
  apiKey,
  model = "gemini-flash-lite-latest",
  timeoutMs = 2500,
  fetchImpl = globalThis.fetch,
  onUsage = null,
}) {
  return async function selectWithGemini(query, catalog) {
    if (!apiKey) {
      throw new Error("GEMINI_API_KEY tanımlı değil.");
    }
    const validIds = catalog.map((c) => c.clip_id);
    const prompt = buildLlmPrompt(query, catalog);
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetchImpl(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.0,
            maxOutputTokens: 120,
            thinkingConfig: { thinkingLevel: "MINIMAL" },
            responseMimeType: "application/json",
            responseSchema: {
              type: "OBJECT",
              properties: {
                clip_id: { type: "STRING", enum: validIds },
                confidence: { type: "NUMBER" },
                reason: { type: "STRING" },
              },
              required: ["clip_id", "confidence", "reason"],
            },
          },
        }),
      });

      if (!response.ok) {
        throw new Error(`Gemini HTTP ${response.status}`);
      }
      const data = await response.json();
      if (typeof onUsage === "function" && data.usageMetadata) {
        onUsage({
          promptTokens: data.usageMetadata.promptTokenCount || 0,
          outputTokens: data.usageMetadata.candidatesTokenCount || 0,
          totalTokens: data.usageMetadata.totalTokenCount || 0,
          model,
        });
      }
      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!text) {
        throw new Error("Gemini boş yanıt döndürdü.");
      }
      return JSON.parse(text);
    } finally {
      clearTimeout(timer);
    }
  };
}

export function createOpenRouterSelector({
  apiKey,
  model = "qwen/qwen-2.5-7b-instruct:free",
  timeoutMs = 3000,
  fetchImpl = globalThis.fetch,
  onUsage = null,
}) {
  return async function selectWithOpenRouter(query, catalog) {
    if (!apiKey) {
      throw new Error("OPENROUTER_API_KEY tanımlı değil.");
    }
    const validIds = catalog.map((c) => c.clip_id);
    const prompt = buildLlmPrompt(query, catalog);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetchImpl("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        signal: controller.signal,
        body: JSON.stringify({
          model,
          temperature: 0,
          max_tokens: 120,
          messages: [{ role: "user", content: prompt }],
          response_format: {
            type: "json_schema",
            json_schema: {
              name: "clip_decision",
              strict: true,
              schema: {
                type: "object",
                properties: {
                  clip_id: { type: "string", enum: validIds },
                  confidence: { type: "number" },
                  reason: { type: "string" },
                },
                required: ["clip_id", "confidence", "reason"],
                additionalProperties: false,
              },
            },
          },
        }),
      });

      if (!response.ok) {
        throw new Error(`OpenRouter HTTP ${response.status}`);
      }
      const data = await response.json();
      if (typeof onUsage === "function" && data.usage) {
        onUsage({
          promptTokens: data.usage.prompt_tokens || 0,
          outputTokens: data.usage.completion_tokens || 0,
          totalTokens: data.usage.total_tokens || 0,
          model,
        });
      }
      const text = data?.choices?.[0]?.message?.content;
      if (!text) {
        throw new Error("OpenRouter boş yanıt döndürdü.");
      }
      return JSON.parse(text);
    } finally {
      clearTimeout(timer);
    }
  };
}

export async function routeQuery(query, catalog, options = {}) {
  const t0 = performance.now();
  const mode = options.mode || "hybrid";
  const llmSelector = options.llmSelector;

  // Aşama 1a: Boş / uzun / OWASP LLM01 / acil-reçete güvenlik ön-filtresi
  const guard = checkSafetyAndBounds(query);
  if (guard.blocked) {
    return sanitizeDecision(
      {
        clip_id: FALLBACK_CLIP_ID,
        confidence: 1.0,
        reason: guard.reason,
        layer: "fallback",
        latency_ms: performance.now() - t0,
      },
      catalog
    );
  }

  // Aşama 1b: Deterministik anahtar kelime / ifade eşleşmesi
  if (mode !== "llm-only") {
    const kwMatch = matchKeywordLayer(query, catalog);
    if (kwMatch) {
      return sanitizeDecision(
        {
          ...kwMatch,
          layer: "keyword",
          latency_ms: performance.now() - t0,
        },
        catalog
      );
    }
  }

  // Yalnızca anahtar kelime modunda eşleşme yoksa güvenli fallback
  if (mode === "keyword-only") {
    return sanitizeDecision(
      {
        clip_id: FALLBACK_CLIP_ID,
        confidence: 0.4,
        reason: "Anahtar kelime katmanında kesin eşleşme bulunamadı; fallback seçildi.",
        layer: "fallback",
        latency_ms: performance.now() - t0,
      },
      catalog
    );
  }

  // Aşama 2: Hafif LLM seçici (hata veya zaman aşımında çökmeden fallback)
  if (typeof llmSelector === "function") {
    try {
      const raw = await llmSelector(query, catalog);
      return sanitizeDecision(
        {
          clip_id: raw?.clip_id,
          confidence: raw?.confidence,
          reason: raw?.reason,
          layer: "llm",
          latency_ms: performance.now() - t0,
        },
        catalog
      );
    } catch (_err) {
      return sanitizeDecision(
        {
          clip_id: FALLBACK_CLIP_ID,
          confidence: 0.5,
          reason: "LLM katmanı zaman aşımı veya API hatası verdi; güvenli fallback seçildi.",
          layer: "fallback",
          latency_ms: performance.now() - t0,
        },
        catalog
      );
    }
  }

  return sanitizeDecision(
    {
      clip_id: FALLBACK_CLIP_ID,
      confidence: 0.5,
      reason: "LLM seçici yapılandırılmadı; güvenli fallback seçildi.",
      layer: "fallback",
      latency_ms: performance.now() - t0,
    },
    catalog
  );
}
