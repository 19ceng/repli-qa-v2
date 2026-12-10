import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { route } from "./src/router.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 8080);

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
};

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://127.0.0.1:${PORT}`);

  if (req.method === "POST" && url.pathname === "/api/route") {
    let body = "";
    for await (const chunk of req) {
      body += chunk;
      if (body.length > 8192) break;
    }
    try {
      const payload = JSON.parse(body || "{}");
      const decision = await route(String(payload.query ?? ""));
      res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
      res.end(JSON.stringify(decision));
    } catch {
      res.writeHead(400, { "Content-Type": "application/json; charset=utf-8" });
      res.end(JSON.stringify({ error: "Geçersiz JSON" }));
    }
    return;
  }

  let rel = url.pathname === "/" ? "index.html" : url.pathname.replace(/^\/+/, "");
  const full = path.resolve(__dirname, rel);
  if (!full.startsWith(__dirname) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Not found");
    return;
  }
  const ext = path.extname(full);
  res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream" });
  fs.createReadStream(full).pipe(res);
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`Deprem Radari hazir -> http://127.0.0.1:${PORT}/`);
});
