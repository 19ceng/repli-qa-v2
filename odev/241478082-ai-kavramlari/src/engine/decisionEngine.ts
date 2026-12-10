import { performance } from "node:perf_hooks";
import { GoogleGenAI, Type } from "@google/genai";
import { z } from "zod";
import type { DecisionResult, DecisionWithUsage, TokenUsage } from "../types.js";
import {
  CATALOG,
  checkSecurityGate,
  matchDeterministicKeyword,
  VALID_CLIP_IDS,
  VALID_CLIP_ID_SET,
} from "./normalize.js";

export interface CatalogSummary {
  clip_id: string;
  title: string;
  tags: string[];
}

export interface LlmSelectionInput {
  query: string;
  catalogSummaries: CatalogSummary[];
  allowedClipIds: string[];
}

export interface LlmSelectionOutput {
  clip_id: string;
  confidence: number;
  reason: string;
  usage?: TokenUsage | null;
}

export type LlmSelectorFn = (
  input: LlmSelectionInput
) => Promise<LlmSelectionOutput>;

export interface DecideOptions {
  apiKey?: string;
  model?: string;
  timeoutMs?: number;
  llmSelector?: LlmSelectorFn;
}

const LlmPayloadSchema = z.object({
  clip_id: z.string().min(1),
  confidence: z.number().min(0).max(1),
  reason: z.string().min(1),
});

const DEFAULT_MODEL = "gemini-2.5-flash";

export const LLM_FALLBACK_REASON =
  "LLM seçici soruyu katalog kapsamı dışında buldu; güvenli fallback klibi oynatılıyor.";

export function llmTemplateReason(clipId: string): string {
  return `LLM seçici bu soruyu katalogdaki ${clipId} klibine yönlendirdi.`;
}
const DEFAULT_TIMEOUT_MS = 8000;

/** Gemini'nin geçici yük/kota hataları: tek bir yeniden denemeye değer. */
const TRANSIENT_LLM_STATUS = new Set([429, 500, 503]);

function isTransientLlmError(err: unknown): boolean {
  const status = (err as { status?: unknown } | null)?.status;
  return typeof status === "number" && TRANSIENT_LLM_STATUS.has(status);
}

function sanitizeReason(rawReason: string): string {
  const cleaned = rawReason.replace(/\s+/g, " ").trim();
  if (cleaned.length <= 150) return cleaned;
  return `${cleaned.slice(0, 147)}...`;
}

function buildCatalogSummaries(): CatalogSummary[] {
  return CATALOG.map((entry) => ({
    clip_id: entry.clip_id,
    title: entry.title,
    tags: entry.tags,
  }));
}

function createGeminiSelector(
  apiKey: string,
  model: string,
  timeoutMs: number
): LlmSelectorFn {
  const ai = new GoogleGenAI({ apiKey });

  return async ({ query, catalogSummaries, allowedClipIds }) => {
    const systemInstruction = [
      "Sen yalnızca bir video kesit yönlendiricisisin (Decision Engine).",
      "Kullanıcıya kesinlikle açıklama, tanım, ders anlatımı, kod veya sohbet metni ÜRETME.",
      "Görevin: Kullanıcının sorusunu verilen katalog özetindeki EN UYGUN tek bir clip_id ile eşleştirmek.",
      "Soru yapay zeka kavramlarıyla ilgisizse, belirsizse veya katalogda yoksa mutlaka FALLBACK_01 seç.",
      "reason alanı yalnızca kısa yönlendirme gerekçesi (en fazla 120 karakter Türkçe) olmalıdır.",
    ].join(" ");

    const userPrompt = JSON.stringify({
      question: query,
      catalog: catalogSummaries,
    });

    const apiCall = ai.models.generateContent({
      model,
      contents: userPrompt,
      config: {
        systemInstruction,
        temperature: 0,
        responseMimeType: "application/json",
        responseJsonSchema: {
          type: Type.OBJECT,
          properties: {
            clip_id: {
              type: Type.STRING,
              enum: allowedClipIds,
              description: "Katalogdaki geçerli clip_id değerlerinden yalnızca biri.",
            },
            confidence: {
              type: Type.NUMBER,
              description: "0 ile 1 arasında yönlendirme güven skoru.",
            },
            reason: {
              type: Type.STRING,
              description: "Kısa yönlendirme gerekçesi (en fazla 120 karakter).",
            },
          },
          required: ["clip_id", "confidence", "reason"],
          propertyOrdering: ["clip_id", "confidence", "reason"],
        },
      },
    });

    const timeoutPromise = new Promise<never>((_, reject) => {
      const timer = setTimeout(() => {
        clearTimeout(timer);
        reject(new Error(`Gemini API ${timeoutMs}ms zaman aşımına uğradı.`));
      }, timeoutMs);
    });

    const response = await Promise.race([apiCall, timeoutPromise]);
    const text = response.text?.trim();
    if (!text) {
      throw new Error("Gemini API boş yanıt döndürdü.");
    }

    const parsedJson = JSON.parse(text) as unknown;
    const validated = LlmPayloadSchema.parse(parsedJson);

    const meta = response.usageMetadata;
    const usage: TokenUsage | null = meta
      ? {
          promptTokens: meta.promptTokenCount ?? 0,
          candidatesTokens: meta.candidatesTokenCount ?? 0,
          thoughtsTokens: meta.thoughtsTokenCount ?? 0,
          totalTokens: meta.totalTokenCount ?? 0,
        }
      : null;

    return {
      clip_id: validated.clip_id,
      confidence: validated.confidence,
      reason: validated.reason,
      usage,
    };
  };
}

function makeFallbackResult(
  startMs: number,
  reason: string,
  confidence = 0.5
): DecisionResult {
  return {
    clip_id: "FALLBACK_01",
    confidence,
    reason: sanitizeReason(reason),
    fallback: true,
    layer: "fallback",
    latency_ms: Math.max(0.01, Number((performance.now() - startMs).toFixed(2))),
  };
}

export async function decideQuestionWithUsage(
  rawQuery: string,
  options: DecideOptions = {}
): Promise<DecisionWithUsage> {
  const startMs = performance.now();

  // Stage 0: Deterministic security, bounds, and prompt injection gate (<10ms)
  const gate = checkSecurityGate(rawQuery);
  if (gate.blocked) {
    return {
      decision: makeFallbackResult(startMs, gate.reason, 1),
      usage: null,
    };
  }

  // Stage 1: Deterministic keyword & alias matcher (<10ms)
  const keywordMatch = matchDeterministicKeyword(rawQuery);
  if (keywordMatch) {
    return {
      decision: {
        clip_id: keywordMatch.entry.clip_id,
        confidence: keywordMatch.confidence,
        reason: sanitizeReason(
          `${keywordMatch.entry.clip_id} kavramı deterministik olarak ("${keywordMatch.matchedTag}") eşleşti.`
        ),
        fallback: false,
        layer: "keyword",
        latency_ms: Math.max(
          0.01,
          Number((performance.now() - startMs).toFixed(2))
        ),
      },
      usage: null,
    };
  }

  // Stage 2: Structured LLM Router (Gemini 2.5 Flash)
  const resolvedApiKey =
    options.apiKey !== undefined
      ? options.apiKey
      : typeof process !== "undefined"
        ? process.env.GEMINI_API_KEY
        : undefined;

  const selector =
    options.llmSelector ??
    (resolvedApiKey && resolvedApiKey.trim().length > 0
      ? createGeminiSelector(
          resolvedApiKey.trim(),
          options.model ?? DEFAULT_MODEL,
          options.timeoutMs ?? DEFAULT_TIMEOUT_MS
        )
      : null);

  if (!selector) {
    return {
      decision: makeFallbackResult(
        startMs,
        "GEMINI_API_KEY tanımlı olmadığı için güvenli fallback döndürüldü.",
        0.5
      ),
      usage: null,
    };
  }

  try {
    const input: LlmSelectionInput = {
      query: rawQuery.trim(),
      catalogSummaries: buildCatalogSummaries(),
      allowedClipIds: VALID_CLIP_IDS,
    };
    let llmResult: LlmSelectionOutput;
    try {
      llmResult = await selector(input);
    } catch (err) {
      // Geçici hatada tek bir yeniden deneme; o da başarısız olursa dıştaki catch fallback döndürür.
      if (!isTransientLlmError(err)) throw err;
      llmResult = await selector(input);
    }

    const parsed = LlmPayloadSchema.safeParse(llmResult);
    if (!parsed.success || !VALID_CLIP_ID_SET.has(parsed.data.clip_id)) {
      return {
        decision: makeFallbackResult(
          startMs,
          "Model katalog dışı bir clip_id döndürdü; güvenli fallback uygulandı.",
          0.5
        ),
        usage: llmResult.usage ?? null,
      };
    }

    // Üretim yasağı: modelin serbest metni (reason) arayüze gitmez.
    // Kullanıcı yalnızca sabit şablonu görür; ham gerekçe llmReason olarak eval/log içindir.
    if (parsed.data.clip_id === "FALLBACK_01") {
      return {
        decision: makeFallbackResult(
          startMs,
          LLM_FALLBACK_REASON,
          parsed.data.confidence
        ),
        usage: llmResult.usage ?? null,
        llmReason: parsed.data.reason,
      };
    }

    return {
      decision: {
        clip_id: parsed.data.clip_id,
        confidence: Number(parsed.data.confidence.toFixed(2)),
        reason: llmTemplateReason(parsed.data.clip_id),
        fallback: false,
        layer: "llm",
        latency_ms: Math.max(
          0.01,
          Number((performance.now() - startMs).toFixed(2))
        ),
      },
      usage: llmResult.usage ?? null,
      llmReason: parsed.data.reason,
    };
  } catch {
    return {
      decision: makeFallbackResult(
        startMs,
        "LLM yönlendirici yanıt veremedi; güvenli fallback döndürüldü.",
        0.5
      ),
      usage: null,
    };
  }
}

export async function decideQuestion(
  rawQuery: string,
  options: DecideOptions = {}
): Promise<DecisionResult> {
  const { decision } = await decideQuestionWithUsage(rawQuery, options);
  return decision;
}
