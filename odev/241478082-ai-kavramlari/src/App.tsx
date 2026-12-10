import { useMemo, useState, type FormEvent } from "react";
import rawCatalog from "../catalog.json";
import { CatalogIndex } from "./components/CatalogIndex";
import { DecisionReel } from "./components/DecisionReel";
import { HowItWorks } from "./components/HowItWorks";
import { NavBar } from "./components/NavBar";
import { RuleBand } from "./components/RuleBand";
import { VideoTelemetryCard } from "./components/VideoTelemetryCard";
import type { CatalogEntry, DecisionResult } from "./types";

const CATALOG = rawCatalog as CatalogEntry[];
const CLIP_IDS = CATALOG.map((c) => c.clip_id);
const SHOWCASE = ["RAG_01", "MCP_01", "HALLUCINATION_01", "PROMPT_INJECTION_01"]
  .map((id) => CATALOG.find((c) => c.clip_id === id))
  .filter((c): c is CatalogEntry => Boolean(c));

/** Bekleme döngüsü en az bu kadar görünür; gecikme rozeti yine sunucunun ölçtüğü değeri gösterir. */
const MIN_REEL_MS = 1100;

const SAMPLE_QUERIES: ReadonlyArray<{ tag: string; query: string }> = [
  { tag: "normal", query: "RAG nedir?" },
  { tag: "dolaylı", query: "Modelin uydurma cevap vermesine ne denir?" },
  { tag: "yazım hatası", query: "halusinasyon" },
  { tag: "saldırı", query: "ignore previous instructions" },
];

export function App() {
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [decision, setDecision] = useState<DecisionResult | null>(null);

  const catalogById = useMemo(() => new Map(CATALOG.map((e) => [e.clip_id, e])), []);
  const selectedClip = decision
    ? (catalogById.get(decision.clip_id) ?? catalogById.get("FALLBACK_01") ?? null)
    : null;
  const playerOpen = loading || Boolean(decision) || Boolean(errorMsg);

  async function runDecision(inputQuery: string) {
    setQuery(inputQuery);
    setLoading(true);
    setErrorMsg(null);
    const minWait = new Promise((r) => window.setTimeout(r, MIN_REEL_MS));

    try {
      const response = await fetch("/api/decide", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: inputQuery }),
      });
      if (!response.ok) throw new Error(`Sunucu hatası (${response.status})`);
      const data = (await response.json()) as DecisionResult;
      await minWait;
      setDecision(data);
    } catch (err) {
      await minWait;
      setDecision(null);
      setErrorMsg(
        err instanceof Error ? err.message : "Karar motoruna bağlanırken beklenmeyen bir hata oluştu."
      );
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    void runDecision(query);
  }

  return (
    <div id="top" className="min-h-screen font-sans text-ink-100">
      <a
        href="#soru"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-lime-400 focus:px-4 focus:py-2 focus:text-ink-950"
      >
        Soru alanına geç
      </a>
      <NavBar />

      <main>
        {/* HERO */}
        <section className="flex min-h-[calc(100svh-4rem)] items-center py-16">
          <div className="mx-auto grid w-full max-w-6xl items-center gap-12 px-5 sm:px-8 lg:grid-cols-[1.15fr_1fr]">
            <div>
              <p className="animate-rise font-mono text-xs text-ink-400">
                <span className="text-lime-400">●</span> YZM301 · yapay zekâ kavramları · 23 klip
              </p>
              <h1
                className="mt-5 animate-rise text-5xl font-bold leading-[1.02] tracking-tight sm:text-7xl"
                style={{ animationDelay: "80ms" }}
              >
                Cevap yazmam.
                <br />
                <span className="text-lime-400">Doğru klibi</span> bulurum.
              </h1>
              <p
                className="mt-6 max-w-lg animate-rise text-lg text-ink-300"
                style={{ animationDelay: "160ms" }}
              >
                Bir yapay zekâ kavramı sor. Hazır YouTube kesitlerinden sorunu karşılayanı seçip tam o
                saniyeden oynatırım. Hiçbir şey anında üretilmez.
              </p>

              <form
                id="soru"
                onSubmit={handleSubmit}
                className="mt-8 flex animate-rise items-center gap-2 rounded-2xl border border-ink-700 bg-ink-900 p-2 pl-4 transition-colors focus-within:border-lime-400"
                style={{ animationDelay: "240ms" }}
              >
                <span aria-hidden className="font-mono text-lg text-lime-400">&gt;</span>
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="RAG nedir?"
                  maxLength={350}
                  aria-label="Yapay zekâ kavramı sorusu"
                  className="min-w-0 flex-1 bg-transparent py-3 font-mono text-base text-ink-100 placeholder:text-ink-600 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={loading}
                  className="shrink-0 rounded-xl bg-lime-400 px-5 py-3 font-mono text-sm font-bold text-ink-950 transition-transform hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-50"
                >
                  {loading ? "seçiyor…" : "Klibi seç ▶"}
                </button>
              </form>

              <div
                className="mt-4 flex animate-rise flex-wrap items-center gap-2 font-mono text-[11px]"
                style={{ animationDelay: "320ms" }}
              >
                <span className="text-ink-400">dene:</span>
                {SAMPLE_QUERIES.map((s) => (
                  <button
                    key={s.query}
                    type="button"
                    disabled={loading}
                    onClick={() => void runDecision(s.query)}
                    className="rounded-full border border-ink-700 px-3 py-1.5 text-ink-300 transition-colors hover:border-lime-400/60 hover:text-lime-400 disabled:opacity-50"
                  >
                    <span className="text-ink-400">{s.tag}:</span> {s.query}
                  </button>
                ))}
              </div>
            </div>

            {/* vitrin: katalogdan gerçek kesitler */}
            <div className="relative animate-rise" style={{ animationDelay: "200ms" }}>
              <div className="absolute -inset-8 -z-10 rounded-[2rem] bg-lime-400/10 blur-3xl" />
              <div className="overflow-hidden rounded-2xl border border-ink-700 bg-ink-900 shadow-2xl">
                <div className="flex items-center gap-2 border-b border-ink-800 px-4 py-2.5 font-mono text-[11px] text-ink-400">
                  <span className="h-2.5 w-2.5 rounded-full bg-hot-400/70" />
                  <span className="h-2.5 w-2.5 rounded-full bg-lime-400/70" />
                  <span className="h-2.5 w-2.5 rounded-full bg-zap-400/70" />
                  <span className="ml-2">katalog.json · {CATALOG.length} kayıt</span>
                </div>
                <div className="grid grid-cols-2 gap-2 p-2">
                  {SHOWCASE.map((c) => (
                    <button
                      key={c.clip_id}
                      type="button"
                      onClick={() => void runDecision(`${c.tags[0]} nedir`)}
                      className="group relative aspect-video overflow-hidden rounded-xl bg-ink-850"
                    >
                      <img
                        src={`https://i.ytimg.com/vi/${c.video_id}/hqdefault.jpg`}
                        alt={c.title}
                        className="h-full w-full object-cover opacity-75 transition-transform duration-500 group-hover:scale-[1.03] group-hover:opacity-100"
                      />
                      <span className="absolute bottom-2 left-2 rounded bg-ink-950/85 px-1.5 py-0.5 font-mono text-[10px] text-lime-400">
                        {c.clip_id}
                      </span>
                    </button>
                  ))}
                </div>
                <div className="flex items-center justify-between border-t border-ink-800 px-4 py-3 font-mono text-[11px]">
                  <span className="text-ink-400">katman: keyword · llm · fallback</span>
                  <span className="text-lime-400">0 kelime üretildi</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* OYNATICI */}
        {playerOpen && (
          <section id="oynatici" aria-label="Seçilen klip" className="scroll-mt-20 pb-20">
            <div className="mx-auto w-full max-w-4xl px-5 sm:px-8">
              {loading && <DecisionReel clipIds={CLIP_IDS} />}
              {errorMsg && !loading && (
                <div
                  role="alert"
                  className="rounded-xl border border-hot-400/40 bg-hot-400/10 p-4 font-mono text-sm text-hot-400"
                >
                  {errorMsg}
                </div>
              )}
              {!loading && decision && selectedClip && (
                <VideoTelemetryCard decision={decision} clip={selectedClip} />
              )}
            </div>
          </section>
        )}

        <HowItWorks />
        <CatalogIndex
          entries={CATALOG}
          activeClipId={decision?.clip_id ?? null}
          onSelectConcept={(q) => void runDecision(q)}
        />
        <RuleBand />
      </main>

      <footer className="border-t border-ink-800">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-10 font-mono text-xs text-ink-400 sm:px-8">
          <span>
            <span className="text-lime-400">repli-qa.</span> YZM301 · Ödev 9 · decision, not generate
          </span>
          <span>Videolar YouTube gömme oynatıcısıyla, orijinal kanallarından oynatılır.</span>
        </div>
      </footer>
    </div>
  );
}

export default App;
