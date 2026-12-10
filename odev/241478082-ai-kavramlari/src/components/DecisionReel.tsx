import { useEffect, useRef, useState } from "react";

interface DecisionReelProps {
  clipIds: string[];
}

const STAGES = [
  { key: "gate", label: "güvenlik kapısı" },
  { key: "keyword", label: "anahtar kelime" },
  { key: "llm", label: "llm seçici" },
] as const;

const QUIPS = [
  "23 hazır klip karıştırılıyor…",
  "hiçbir cevap üretilmiyor, söz.",
  "doğru 55 saniye aranıyor…",
  "katalog dışına çıkmak yasak.",
];

/**
 * Bekleme döngüsü: karar motoru çalışırken katalogdaki clip_id'ler
 * slot makinesi gibi döner. Görsel metafor: sistem cevap yazmaz, hazır
 * klipler arasından SEÇER.
 */
export function DecisionReel({ clipIds }: DecisionReelProps) {
  const [tick, setTick] = useState(0);
  const [stage, setStage] = useState(0);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    boxRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, []);

  useEffect(() => {
    const reel = window.setInterval(() => setTick((t) => t + 1), 70);
    const s1 = window.setTimeout(() => setStage(1), 280);
    const s2 = window.setTimeout(() => setStage(2), 620);
    return () => {
      window.clearInterval(reel);
      window.clearTimeout(s1);
      window.clearTimeout(s2);
    };
  }, []);

  const at = (offset: number) => clipIds[(tick + offset) % clipIds.length];
  const quip = QUIPS[Math.floor(tick / 14) % QUIPS.length];

  return (
    <div
      ref={boxRef}
      role="status"
      aria-live="polite"
      aria-label="Karar motoru katalogdan klip seçiyor"
      className="relative overflow-hidden rounded-2xl border border-ink-700 bg-ink-900 p-5 sm:p-7 animate-pop"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 h-1/3 bg-gradient-to-b from-transparent via-lime-400/5 to-transparent animate-scan"
      />

      <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
        {STAGES.map((s, i) => (
          <span key={s.key} className="flex items-center gap-2">
            <span
              className={`rounded-full border px-2.5 py-1 transition-colors ${
                i < stage
                  ? "border-lime-400/50 text-lime-400"
                  : i === stage
                    ? "border-zap-400 text-zap-400 animate-pulse"
                    : "border-ink-700 text-ink-400"
              }`}
            >
              {i < stage ? "✓ " : ""}
              {s.label}
            </span>
            {i < STAGES.length - 1 && <span className="text-ink-600">→</span>}
          </span>
        ))}
      </div>

      <div className="mt-6 flex items-center gap-4">
        <div className="relative h-[120px] flex-1 overflow-hidden rounded-xl border border-ink-700 bg-ink-950">
          <div aria-hidden className="absolute inset-x-0 top-0 h-10 bg-gradient-to-b from-ink-950 to-transparent z-10" />
          <div aria-hidden className="absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-ink-950 to-transparent z-10" />
          <div className="absolute inset-x-3 top-1/2 -translate-y-1/2 h-11 rounded-lg border border-lime-400/60 bg-lime-400/[0.06]" />
          <div className="relative flex h-full flex-col items-center justify-center font-mono leading-[40px]">
            <span className="text-sm text-ink-600">{at(0)}</span>
            <span className="text-lg sm:text-xl font-bold text-lime-400 tracking-wide">{at(1)}</span>
            <span className="text-sm text-ink-600">{at(2)}</span>
          </div>
        </div>
      </div>

      <p className="mt-4 font-mono text-xs text-ink-300">
        <span className="text-lime-400">$</span> {quip}
        <span className="ml-0.5 inline-block w-2 animate-blink text-lime-400">▌</span>
      </p>
    </div>
  );
}
