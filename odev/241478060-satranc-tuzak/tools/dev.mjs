// Yerel geliştirme sunucusu: statik dosyalar + Vercel'deki aynı api/route.js. `npm run dev`
// .env dosyasını okur (yalnızca yerelde); anahtar tarayıcıya gönderilmez.
import { createServer } from "node:http";
import { readFileSync, existsSync, statSync } from "node:fs";
import { join, extname, normalize, sep } from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const require = createRequire(import.meta.url);

const envFile = join(ROOT, ".env");
if (existsSync(envFile)) {
  for (const line of readFileSync(envFile, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}
const route = require("../api/route.js");
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".json": "application/json; charset=utf-8", ".png": "image/png", ".css": "text/css" };
const PORT = Number(process.env.PORT) || 3000;

createServer((req, res) => {
  const url = new URL(req.url, "http://x");
  if (url.pathname === "/api/route") {
    let raw = "";
    req.on("data", (c) => { raw += c; if (raw.length > 10000) req.destroy(); });
    req.on("end", () => { req.body = raw; route(req, res); });
    return;
  }
  const file = normalize(join(ROOT, url.pathname === "/" ? "index.html" : decodeURIComponent(url.pathname)));
  const hidden = file.slice(ROOT.length).split(sep).some((p) => p.startsWith(".") || p === "node_modules");
  if (!file.startsWith(ROOT) || hidden || !existsSync(file) || !statSync(file).isFile()) { res.statusCode = 404; return res.end("yok"); }
  res.setHeader("Content-Type", TYPES[extname(file)] || "application/octet-stream");
  res.end(readFileSync(file));
}).listen(PORT, () => {
  console.log(`http://localhost:${PORT}  (LLM katmanı: ${process.env.OPENROUTER_API_KEY ? "açık, " + (process.env.OPENROUTER_MODEL || "varsayılan model") : "kapalı, .env içinde anahtar yok"})`);
});
