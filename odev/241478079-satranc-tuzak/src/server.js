import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { loadCatalog } from "./clips/index.js";
import { resolveLlmConfig } from "./llm/index.js";
import { loadEnvFile, routeQuery } from "./router/index.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, "..");
const PUBLIC_DIR = path.join(PROJECT_ROOT, "public");

loadEnvFile();

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
};

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(payload));
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = "";
    req.on("data", (chunk) => {
      raw += chunk;
      if (raw.length > 32 * 1024) reject(new Error("Payload too large"));
    });
    req.on("end", () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error("Invalid JSON"));
      }
    });
    req.on("error", reject);
  });
}

const server = http.createServer(async (req, res) => {
  const reqUrl = new URL(req.url || "/", "http://127.0.0.1");

  if (req.method === "GET" && reqUrl.pathname === "/api/health") {
    const cfg = resolveLlmConfig();
    return sendJson(res, 200, {
      ok: true,
      llm_configured: Boolean(cfg.provider),
      provider: cfg.provider,
      model: cfg.model,
    });
  }

  if (req.method === "GET" && reqUrl.pathname === "/api/catalog") {
    return sendJson(res, 200, loadCatalog());
  }

  if (req.method === "POST" && reqUrl.pathname === "/api/ask") {
    try {
      const body = await readJsonBody(req);
      const result = await routeQuery(String(body?.query ?? ""));
      return sendJson(res, 200, result);
    } catch (err) {
      return sendJson(res, 400, { error: err.message });
    }
  }

  const relPath = reqUrl.pathname === "/" ? "index.html" : reqUrl.pathname.replace(/^\/+/, "");
  const filePath = path.resolve(PUBLIC_DIR, relPath);
  if (!filePath.startsWith(PUBLIC_DIR) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    return res.end("Not found");
  }

  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, { "Content-Type": MIME_TYPES[ext] || "application/octet-stream" });
  return fs.createReadStream(filePath).pipe(res);
});

const port = Number(process.env.PORT || 3042);
server.listen(port, "127.0.0.1", () => {
  console.log(`Satranc Sahne listening on http://127.0.0.1:${port}`);
});
