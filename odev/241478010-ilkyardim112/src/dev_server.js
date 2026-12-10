// Yerel geliştirme sunucusu: statik dosyalar + /api/route (Vercel fonksiyonunun aynısı). npm run dev → http://localhost:3112
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { loadEnv } from "./env.js";

loadEnv();
const { default: handler } = await import("../api/route.js");
const ROOT = fileURLToPath(new URL("../", import.meta.url));
const TYPES = { ".html": "text/html; charset=utf-8", ".json": "application/json; charset=utf-8", ".js": "text/javascript", ".css": "text/css" };
const PUBLIC = new Set(["/index.html", "/catalog.json"]);

createServer(async (req, res) => {
  const url = new URL(req.url, "http://x");
  if (url.pathname === "/api/route") {
    let raw = "";
    for await (const chunk of req) raw += chunk;
    const shim = {
      status(code) { res.statusCode = code; return shim; },
      setHeader: (k, v) => res.setHeader(k, v),
      json(obj) { res.setHeader("Content-Type", "application/json; charset=utf-8"); res.end(JSON.stringify(obj)); },
    };
    return handler({ method: req.method, body: raw }, shim);
  }
  const path = url.pathname === "/" ? "/index.html" : normalize(url.pathname).split("\\").join("/");
  if (!PUBLIC.has(path)) { res.statusCode = 404; return res.end("not found"); }
  res.setHeader("Content-Type", TYPES[extname(path)] ?? "application/octet-stream");
  res.end(await readFile(join(ROOT, path)));
}).listen(Number(process.env.PORT ?? 3112), () => console.log(`ilkyardim112: http://localhost:${process.env.PORT ?? 3112}`));
