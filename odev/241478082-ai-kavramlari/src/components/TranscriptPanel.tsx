import { useEffect, useRef, useState } from "react";
import { activeSegmentIndex } from "../engine/segments";
import type { CatalogEntry } from "../types";

/** Gömülü YouTube oynatıcısından (enablejsapi=1) gelen currentTime bilgisini dinler. */
function usePlayerTime(clip: CatalogEntry): number {
  const [time, setTime] = useState(clip.start_s);
  useEffect(() => {
    setTime(clip.start_s);
    const onMessage = (ev: MessageEvent) => {
      if (typeof ev.data !== "string" || ev.origin !== "https://www.youtube.com") return;
      try {
        const data = JSON.parse(ev.data) as { event?: string; info?: { currentTime?: number } };
        const t = data.info?.currentTime;
        if (data.event === "infoDelivery" && typeof t === "number") setTime(t);
      } catch {
        /* YouTube dışı mesaj */
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [clip.clip_id, clip.start_s]);
  return time;
}

/** Altyazı satırı olmayan kayıtlarda hiçbir şey göstermez. */
export function TranscriptPanel({ clip }: { clip: CatalogEntry }) {
  const time = usePlayerTime(clip);
  const active = activeSegmentIndex(clip.segments, time);
  const activeRef = useRef<HTMLLIElement>(null);

  useEffect(() => {
    activeRef.current?.scrollIntoView({ block: "nearest" });
  }, [active]);

  if (clip.segments.length === 0) return null;

  return (
    <div className="rounded-xl border border-ink-800 bg-ink-900/60 px-4 py-3">
      <p className="mb-2 font-mono text-[11px] uppercase tracking-widest text-ink-400">transkript</p>
      <ul className="max-h-48 space-y-2 overflow-y-auto text-sm">
        {clip.segments.map((seg, i) => (
          <li
            key={`${seg.t}-${i}`}
            ref={i === active ? activeRef : undefined}
            className={i === active ? "text-lime-400" : "text-ink-300"}
          >
            <span className="font-mono text-[11px] text-ink-400">
              {Math.floor(seg.t / 60)}:{String(Math.floor(seg.t % 60)).padStart(2, "0")}
            </span>{" "}
            {clip.language === "en" && seg.text_tr ? (
              <>
                {seg.text_tr}
                <span className="block text-xs text-ink-400">{seg.text}</span>
              </>
            ) : (
              seg.text
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
