import { z } from "zod";

export const DecisionLayerSchema = z.enum(["keyword", "llm", "fallback"]);
export type DecisionLayer = z.infer<typeof DecisionLayerSchema>;

export const TranscriptSegmentSchema = z.object({
  t: z.number().nonnegative(),
  text: z.string().min(1),
  text_tr: z.string().min(1).optional(),
});
export type TranscriptSegment = z.infer<typeof TranscriptSegmentSchema>;

export const CatalogEntrySchema = z
  .object({
    clip_id: z.string().min(1),
    source_url: z.string().url(),
    video_id: z.string().min(5),
    start_s: z.number().int().nonnegative(),
    end_s: z.number().int().positive(),
    title: z.string().min(1),
    transcript: z.string().min(1),
    /** Çevrimdışı, önceden yazılmış kısa Türkçe özet (soru anında üretilmez). */
    summary_tr: z.string().min(1),
    channel: z.string().min(1),
    /** true: aralık/transkript henüz elle doğrulanmadı. */
    needs_review: z.boolean(),
    tags: z.array(z.string().min(1)).min(1),
    /** Videonun konuşma/altyazı dili. */
    language: z.enum(["tr", "en"]),
    /** Videonun tamamının 2–4 cümlelik Türkçe özeti (çevrimdışı yazılmış). */
    video_summary_tr: z.string().min(1),
    /** YouTube altyazısından okunmuş zaman damgalı satırlar; altyazı yoksa boş. */
    segments: z.array(TranscriptSegmentSchema),
  })
  .refine(
    (entry) => {
      const duration = entry.end_s - entry.start_s;
      return duration >= 10 && duration <= 60;
    },
    { message: "Clip duration (end_s - start_s) must be between 10 and 60 seconds." }
  );

export type CatalogEntry = z.infer<typeof CatalogEntrySchema>;

export const DecisionResultSchema = z.object({
  clip_id: z.string().min(1),
  confidence: z.number().min(0).max(1),
  reason: z.string().min(1),
  fallback: z.boolean(),
  layer: DecisionLayerSchema,
  latency_ms: z.number().nonnegative(),
});

export type DecisionResult = z.infer<typeof DecisionResultSchema>;

export interface TokenUsage {
  promptTokens: number;
  candidatesTokens: number;
  thoughtsTokens: number;
  totalTokens: number;
}

export interface DecisionWithUsage {
  decision: DecisionResult;
  usage: TokenUsage | null;
  /** LLM'in ham gerekçesi: yalnızca eval/log içindir, arayüze gönderilmez. */
  llmReason?: string;
}
