// Yerel geliştirme sunucusu: Vercel'deki düzeni taklit eder (dist/ statik + POST /api/decide).
import { createServer } from "node:http";
import { existsSync, readFileSync, statSync } from "node:fs";
import { extname, join, normalize } from "node:path";
import handler from "../api/decide";

for (const f of [".env"]) if (existsSync(f)) for (const line of readFileSync(f, "utf8").replace(/^﻿/, "").split(/\r?\n/)) {
  const m = line.match(/^\s*([A-Z_][A-Z0-9_]*)\s*=\s*(.*)\s*$/); if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
}
const DIST = join(process.cwd(), "dist");
const MIME: Record<string, string> = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".mp3": "audio/mpeg", ".json": "application/json", ".svg": "image/svg+xml" };
const PORT = Number(process.env.PORT || 3000);

createServer(async (req, res) => {
  if (req.url?.startsWith("/api/decide")) {
    let raw = ""; for await (const ch of req) raw += ch;
    const vres: any = { status(c: number) { res.statusCode = c; return vres; }, setHeader: (k: string, v: string) => res.setHeader(k, v), send(b: string) { res.end(b); return vres; } };
    let body: unknown = raw; try { body = JSON.parse(raw); } catch { /* handler 400 döner */ }
    return handler({ method: req.method, body, headers: req.headers }, vres);
  }
  let p = normalize(decodeURIComponent((req.url || "/").split("?")[0])).replace(/^(\.\.[/\\])+/, "");
  let file = join(DIST, p);
  if (!file.startsWith(DIST) || !existsSync(file) || statSync(file).isDirectory()) file = join(DIST, "index.html");
  res.setHeader("Content-Type", MIME[extname(file)] ?? "application/octet-stream");
  res.end(readFileSync(file));
}).listen(PORT, () => console.log(`Kariyer Klip Seçici · http://localhost:${PORT} · ${process.env.TYPESAFE_API_KEY ? "JEV açık" : "JEV KAPALI (yalnızca anahtar kelime + fallback)"}`));
