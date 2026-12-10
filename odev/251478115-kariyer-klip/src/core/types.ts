export type Layer = "keyword" | "llm" | "fallback";

/** SPEC §3: karar sözleşmesi. Bu altı alan dışında hiçbir şey dönmez. */
export interface Decision {
  clip_id: string;
  confidence: number;
  reason: string;
  fallback: boolean;
  layer: Layer;
  latency_ms: number;
}

export interface Clip {
  clip_id: string; source_url: string; video_id: string; channel: string;
  start_s: number; end_s: number; title: string; transcript: string; transcript_kind?: string;
  verified?: boolean; tags: string[]; role?: "fallback";
}

export interface JevConfig { apiKey: string; baseUrl: string; model: string; timeoutMs: number; minConfidence: number }
export interface DecideDeps { jev?: JevConfig; fetchImpl?: typeof fetch }
