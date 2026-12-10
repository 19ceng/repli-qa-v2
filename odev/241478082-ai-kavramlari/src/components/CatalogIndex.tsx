import type { CatalogEntry } from "../types";

interface CatalogIndexProps {
  entries: CatalogEntry[];
  activeClipId: string | null;
  onSelectConcept: (query: string) => void;
}

export function CatalogIndex({ entries, activeClipId, onSelectConcept }: CatalogIndexProps) {
  const concepts = entries.filter((item) => item.clip_id !== "FALLBACK_01");

  return (
    <section id="katalog" className="scroll-mt-16 py-20">
      <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.2em] text-lime-400">katalog</p>
            <h2 className="mt-3 text-3xl font-bold leading-tight sm:text-5xl">
              {concepts.length} kavram, {concepts.length} hazır kesit.
            </h2>
          </div>
          <p className="max-w-sm text-ink-300">
            Bir karta tıkla, karar motoru o kavramı sorulmuş gibi çalışsın. Her kesit 10–60 saniye.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {concepts.map((entry) => {
            const isActive = activeClipId === entry.clip_id;
            const duration = entry.end_s - entry.start_s;
            return (
              <button
                key={entry.clip_id}
                type="button"
                onClick={() => onSelectConcept(`${entry.tags[0]} nedir`)}
                className={`group overflow-hidden rounded-2xl border text-left transition-all hover:-translate-y-0.5 ${
                  isActive
                    ? "border-lime-400 bg-lime-400/[0.06]"
                    : "border-ink-800 bg-ink-900/70 hover:border-ink-600"
                }`}
              >
                <div className="relative aspect-video overflow-hidden bg-ink-850">
                  <img
                    src={`https://i.ytimg.com/vi/${entry.video_id}/hqdefault.jpg`}
                    alt={entry.title}
                    loading="lazy"
                    className="h-full w-full object-cover opacity-80 transition-transform duration-500 group-hover:scale-[1.03] group-hover:opacity-100"
                  />
                  <span className="absolute left-3 top-3 rounded-md bg-ink-950/85 px-2 py-1 font-mono text-[11px] text-lime-400">
                    {entry.clip_id}
                  </span>
                  <span className="absolute bottom-3 right-3 rounded-md bg-ink-950/85 px-2 py-1 font-mono text-[11px] text-ink-100">
                    {duration}s
                  </span>
                  <span className="absolute inset-0 grid place-items-center opacity-0 transition-opacity group-hover:opacity-100">
                    <span className="grid h-12 w-12 place-items-center rounded-full bg-lime-400 text-ink-950">▶</span>
                  </span>
                </div>
                <div className="p-4">
                  <h3 className="line-clamp-2 font-semibold leading-snug text-ink-100">{entry.title}</h3>
                  <p className="mt-1.5 font-mono text-[11px] text-ink-400">
                    {entry.channel} · {entry.start_s}–{entry.end_s}s
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
