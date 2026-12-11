export function RuleBand() {
  return (
    <section id="neden" className="scroll-mt-16 flex min-h-[calc(100svh-4rem)] items-center border-y border-ink-800 bg-ink-900/50 py-20">
      <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-lime-400">neden video klip?</p>
        <h2 className="mt-4 text-5xl font-bold leading-[0.95] tracking-tight sm:text-8xl">
          Anlatmasın,
          <br />
          <span className="text-lime-400">göstersin.</span>
        </h2>

        <div className="mt-14 grid gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-hot-400/30 bg-hot-400/[0.04] p-6">
            <p className="font-mono text-xs text-hot-400">✕ yazılı cevap veren sohbet botu</p>
            <p className="mt-3 text-lg leading-relaxed text-ink-300">
              Her soruya yeni bir metin yazar. Emin bir tonla yanlış söyleyebilir, sorgu başına para
              yakar ve ne söyleyeceğini kimse önceden bilemez.
            </p>
          </div>
          <div className="rounded-2xl border border-lime-400/30 bg-lime-400/[0.04] p-6">
            <p className="font-mono text-xs text-lime-400">✓ bu sayfa</p>
            <p className="mt-3 text-lg leading-relaxed text-ink-100">
              Sorunu, uzmanların anlattığı kısa video kesitlerinden birine yönlendirir. Katalog dışına çıkamaz, bu yüzden
              halüsinasyon görmezsin. Anahtar kelimeyle çözülen sorular 0 $'a mal olur.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
