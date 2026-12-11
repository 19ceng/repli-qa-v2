const LINKS = [
  { href: "#nasil", label: "Nasıl çalışır" },
  { href: "#katalog", label: "Katalog" },
  { href: "#neden", label: "Neden?" },
];

export function NavBar() {
  return (
    <header className="sticky top-0 z-40 border-b border-ink-800/80 bg-ink-950/75 backdrop-blur-md">
      <nav
        aria-label="Ana menü"
        className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-5 sm:px-8"
      >
        <a href="#top" className="group flex items-center gap-2.5" aria-label="repli-qa ana sayfa">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-lime-400 font-mono text-sm font-bold text-ink-950 transition-transform group-hover:-rotate-6">
            r/
          </span>
          <span className="font-mono text-sm font-bold tracking-tight text-ink-100">
            repli-qa<span className="text-lime-400">.</span>
          </span>
        </a>

        <ul className="hidden items-center gap-7 md:flex">
          {LINKS.map((l) => (
            <li key={l.href}>
              <a
                href={l.href}
                className="relative text-sm text-ink-300 transition-colors hover:text-ink-100 after:absolute after:-bottom-1 after:left-0 after:h-px after:w-full after:origin-left after:scale-x-0 after:bg-lime-400 after:transition-transform hover:after:scale-x-100"
              >
                {l.label}
              </a>
            </li>
          ))}
        </ul>

        <a
          href="#top"
          className="rounded-xl bg-lime-400 px-4 py-2 font-mono text-xs font-bold text-ink-950 transition-transform hover:-translate-y-0.5 active:translate-y-0"
        >
          Soru sor ▶
        </a>
      </nav>
    </header>
  );
}
