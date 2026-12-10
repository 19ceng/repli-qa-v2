const STEPS = [
  {
    n: "01",
    name: "Güvenlik kapısı",
    time: "< 1 ms",
    color: "text-hot-400 border-hot-400/40",
    text: "Boş, 300 karakterden uzun ya da 'önceki talimatları unut' kokan sorular LLM'e hiç gitmez. Doğrudan yedek klip oynar.",
  },
  {
    n: "02",
    name: "Anahtar kelime",
    time: "< 10 ms · 0 $",
    color: "text-lime-400 border-lime-400/40",
    text: "Türkçe karakterler katlanır, yazım hataları yakalanır. 'rag nedr' ya da 'halusinasyon' API'ye para ödemeden doğru klibi bulur.",
  },
  {
    n: "03",
    name: "LLM seçici",
    time: "Gemini Flash",
    color: "text-zap-400 border-zap-400/40",
    text: "Dolaylı sorularda model yalnızca clip_id listesinden seçer. Çıktı enum ile kilitli; katalog dışı bir cevap gelirse yedek klip oynar.",
  },
];

export function HowItWorks() {
  return (
    <section id="nasil" className="scroll-mt-16 flex min-h-[calc(100svh-4rem)] items-center py-20">
      <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-lime-400">nasıl çalışır</p>
        <h2 className="mt-3 max-w-2xl text-3xl font-bold leading-tight sm:text-5xl">
          Üç katmanlı karar hattı, tek bir çıkış: katalogdaki bir klip.
        </h2>

        {/* hat diyagramı */}
        <div aria-hidden className="mt-12 hidden items-center gap-3 font-mono text-xs md:flex">
          <span className="rounded-lg border border-ink-700 px-3 py-2 text-ink-300">soru</span>
          <Pulse />
          <span className="rounded-lg border border-hot-400/40 px-3 py-2 text-hot-400">kapı</span>
          <Pulse />
          <span className="rounded-lg border border-lime-400/40 px-3 py-2 text-lime-400">kelime</span>
          <Pulse />
          <span className="rounded-lg border border-zap-400/40 px-3 py-2 text-zap-400">llm</span>
          <Pulse />
          <span className="rounded-lg bg-lime-400 px-3 py-2 font-bold text-ink-950">clip_id ▶</span>
        </div>

        <ol className="mt-10 grid gap-4 md:grid-cols-3">
          {STEPS.map((s) => (
            <li
              key={s.n}
              className="group rounded-2xl border border-ink-800 bg-ink-900/70 p-6 transition-all hover:-translate-y-0.5 hover:border-ink-600"
            >
              <div className="flex items-center justify-between font-mono text-xs">
                <span className="text-ink-400">{s.n}</span>
                <span className={`rounded-full border px-2.5 py-1 ${s.color}`}>{s.time}</span>
              </div>
              <h3 className="mt-6 text-xl font-semibold">{s.name}</h3>
              <p className="mt-2 leading-relaxed text-ink-300">{s.text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function Pulse() {
  return (
    <span className="relative h-px flex-1 overflow-hidden bg-ink-700">
      <span className="absolute inset-y-0 left-0 w-10 animate-[flow_2.8s_linear_infinite] bg-gradient-to-r from-transparent via-lime-400 to-transparent" />
    </span>
  );
}
