// Yerel statik sunucu (npm run serve → http://localhost:8080). Canlıda GitHub Pages aynı dosyaları sunar.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
const root = fileURLToPath(new URL("..", import.meta.url));
const types = { ".html": "text/html; charset=utf-8", ".mjs": "text/javascript", ".js": "text/javascript", ".json": "application/json" };
const port = Number(process.argv[2] ?? 8080);
createServer(async (req, res) => {
  const p = normalize(decodeURIComponent(new URL(req.url, "http://x").pathname)).replace(/^[\\/]+/, "");  // Windows'ta normalize("/") → "\"
  if (p.includes("..")) { res.writeHead(403).end(); return; }
  try {
    const body = await readFile(join(root, p || "index.html"));
    res.writeHead(200, { "Content-Type": types[extname(p || "index.html")] ?? "application/octet-stream" }).end(body);
  } catch { res.writeHead(404).end("bulunamadı"); }
}).listen(port, "127.0.0.1", () => console.log(`mutfak-kesit -> http://localhost:${port}`));
