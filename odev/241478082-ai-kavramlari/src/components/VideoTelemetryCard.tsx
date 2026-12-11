import { useEffect, useRef } from "react";
import { ExternalLink } from "lucide-react";
import { TranscriptPanel } from "./TranscriptPanel";
import type { CatalogEntry, DecisionLayer, DecisionResult } from "../types";

interface VideoTelemetryCardProps {
  decision: DecisionResult;
  clip: CatalogEntry;
}

const LAYER_STYLES: Record<DecisionLayer, { label: string; chip: string; dot: string }> = {
  keyword: {
    label: "keyword",
    chip: "border-lime-400/40 bg-lime-400/10 text-lime-400",
    dot: "bg-lime-400",
  },
  llm: {
    label: "llm",
    chip: "border-zap-400/40 bg-zap-400/10 text-zap-400",
    dot: "bg-zap-400",
  },
  fallback: {
    label: "fallback",
    chip: "border-hot-400/40 bg-hot-400/10 text-hot-400",
    dot: "bg-hot-400",
  },
};

function mmss(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

function Chip({ label, value }: { label: string; value: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-md border border-ink-700 bg-ink-850 px-2 py-1">
      <span className="text-ink-400">{label}</span>
      <span className="text-ink-100">{value}</span>
    </span>
  );
}

export function VideoTelemetryCard({ decision, clip }: VideoTelemetryCardProps) {
  const embedUrl = `https://www.youtube.com/embed/${clip.video_id}?start=${clip.start_s}&end=${clip.end_s}&autoplay=1&rel=0&enablejsapi=1`;
  const layer = LAYER_STYLES[decision.layer];
  const cardRef = useRef<HTMLElement>(null);

  useEffect(() => {
    cardRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [decision]);

  return (
    <section
      ref={cardRef}
      aria-label="Seçilen klip ve karar bilgisi"
      className="animate-pop scroll-mt-20 space-y-4"
    >
      {decision.fallback && (
        <p className="font-mono text-sm text-hot-400">
          ⚠ Bu soru katalog dışı ya da şüpheli. Uydurmak yerine güvenli yedek klibi oynatıyorum.
        </p>
      )}

      <div className="overflow-hidden rounded-2xl border border-ink-700 bg-ink-950 shadow-[0_0_0_1px_rgba(196,255,77,0.06),0_30px_80px_-30px_rgba(196,255,77,0.25)]">
        <div className="flex items-center gap-2 border-b border-ink-800 px-4 py-2 font-mono text-[11px] text-ink-400">
          <span className="h-2.5 w-2.5 rounded-full bg-hot-400/70" />
          <span className="h-2.5 w-2.5 rounded-full bg-lime-400/70" />
          <span className="h-2.5 w-2.5 rounded-full bg-zap-400/70" />
          <span className="ml-2 truncate">
            youtube/{clip.video_id} · {mmss(clip.start_s)} → {mmss(clip.end_s)}
          </span>
        </div>
        <div className="aspect-video w-full bg-black">
          <iframe
            key={`${clip.clip_id}-${clip.start_s}-${clip.end_s}`}
            src={embedUrl}
            title={clip.title}
            className="h-full w-full"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            onLoad={(e) =>
              e.currentTarget.contentWindow?.postMessage(
                JSON.stringify({ event: "listening" }),
                "https://www.youtube.com"
              )
            }
          />
        </div>
      </div>

      <div className="space-y-4 px-1">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <h2 className="text-xl sm:text-2xl font-semibold leading-tight text-ink-100">
            {clip.title}
          </h2>
          <a
            href={`${clip.source_url}&t=${clip.start_s}s`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-ink-700 px-3 py-1.5 font-mono text-xs text-ink-300 transition-colors hover:border-lime-400 hover:text-lime-400"
          >
            kaynak: {clip.channel}
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>

        <div className="rounded-xl border-l-2 border-lime-400 bg-ink-900 px-4 py-3">
          <p className="mb-1 font-mono text-[11px] uppercase tracking-widest text-lime-400">
            kısaca
          </p>
          <p className="text-[15px] leading-relaxed text-ink-100">{clip.summary_tr}</p>
        </div>

        <div className="rounded-xl border border-ink-800 bg-ink-900/60 px-4 py-3">
          <p className="mb-1 font-mono text-[11px] uppercase tracking-widest text-ink-400">
            Bu video ne anlatıyor?
          </p>
          <p className="text-sm leading-relaxed text-ink-300">{clip.video_summary_tr}</p>
        </div>

        <TranscriptPanel clip={clip} />

        <a
          href={`https://www.youtube.com/watch?v=${clip.video_id}&t=${clip.end_s}s`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-lg border border-ink-700 px-3 py-1.5 font-mono text-xs text-ink-300 transition-colors hover:border-lime-400 hover:text-lime-400"
        >
          Videonun tamamını YouTube'da izle ▶
        </a>

        <p className="font-mono text-xs text-ink-300">
          <span className="text-ink-400">neden bu klip? </span>
          {decision.reason}
        </p>

        <div className="flex flex-wrap gap-2 font-mono text-[11px]">
          <span className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 ${layer.chip}`}>
            <span className={`h-1.5 w-1.5 rounded-full ${layer.dot}`} />
            katman: {layer.label}
          </span>
          <Chip label="gecikme" value={`${decision.latency_ms.toFixed(1)} ms`} />
          <Chip label="güven" value={`${Math.round(decision.confidence * 100)}%`} />
          <Chip label="aralık" value={`${clip.start_s}–${clip.end_s}s (${clip.end_s - clip.start_s}s)`} />
          <Chip label="clip_id" value={decision.clip_id} />
        </div>
      </div>
    </section>
  );
}
