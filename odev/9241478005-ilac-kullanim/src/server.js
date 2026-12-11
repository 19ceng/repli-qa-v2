import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { routeQuery, createGeminiSelector, createOpenRouterSelector } from "./router.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, "..");

function loadDotEnv(envPath) {
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const val = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, "");
    if (key && !(key in process.env)) {
      process.env[key] = val;
    }
  }
}

loadDotEnv(path.join(ROOT_DIR, ".env"));

const CATALOG = JSON.parse(
  fs.readFileSync(path.join(ROOT_DIR, "catalog.json"), "utf8")
);
const PORT = Number(process.env.PORT || 3000);
const GEMINI_API_KEY = process.env.GEMINI_API_KEY || "";
const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-flash-lite-latest";
const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY || "";
const OPENROUTER_MODEL = process.env.OPENROUTER_MODEL || "qwen/qwen-2.5-7b-instruct:free";
const ROUTER_TIMEOUT_MS = Number(process.env.ROUTER_TIMEOUT_MS || 2500);

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
};

function sendJson(res, status, payload) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  });
  res.end(JSON.stringify(payload));
}

const ACTIVE_MODEL = GEMINI_API_KEY ? GEMINI_MODEL : OPENROUTER_API_KEY ? OPENROUTER_MODEL : null;
const llmSelector = GEMINI_API_KEY
  ? createGeminiSelector({
      apiKey: GEMINI_API_KEY,
      model: GEMINI_MODEL,
      timeoutMs: ROUTER_TIMEOUT_MS,
    })
  : OPENROUTER_API_KEY
    ? createOpenRouterSelector({
        apiKey: OPENROUTER_API_KEY,
        model: OPENROUTER_MODEL,
        timeoutMs: ROUTER_TIMEOUT_MS,
      })
    : null;

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);

  if (req.method === "OPTIONS") {
    return sendJson(res, 204, {});
  }

  if (url.pathname === "/api/health" && req.method === "GET") {
    return sendJson(res, 200, {
      ok: true,
      clips: CATALOG.length,
      llm_configured: Boolean(llmSelector),
      model: ACTIVE_MODEL,
    });
  }

  if (url.pathname === "/api/route" && req.method === "POST") {
    let body = "";
    for await (const chunk of req) {
      body += chunk;
      if (body.length > 8192) {
        return sendJson(res, 413, { error: "Payload too large" });
      }
    }
    let query = "";
    try {
      const parsed = JSON.parse(body || "{}");
      query = typeof parsed.query === "string" ? parsed.query : "";
    } catch {
      query = "";
    }
    const decision = await routeQuery(query, CATALOG, {
      mode: "hybrid",
      llmSelector,
    });
    return sendJson(res, 200, decision);
  }

  // Statik dosyalar: yalnızca bu ödev klasörü içindeki güvenli dosyalar
  let relPath = url.pathname === "/" ? "index.html" : url.pathname.replace(/^\/+/, "");
  const safePath = path.resolve(ROOT_DIR, relPath);
  if (!safePath.startsWith(ROOT_DIR) || path.basename(safePath).startsWith(".env")) {
    res.writeHead(403);
    return res.end("Forbidden");
  }
  if (fs.existsSync(safePath) && fs.statSync(safePath).isFile()) {
    const ext = path.extname(safePath).toLowerCase();
    res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream" });
    return fs.createReadStream(safePath).pipe(res);
  }

  res.writeHead(404);
  res.end("Not found");
});

server.listen(PORT, () => {
  console.log(
    `[ilac-kullanim] Sunucu hazır: http://localhost:${PORT} (LLM: ${
      ACTIVE_MODEL || "kapalı - yalnızca Aşama 1"
    })`
  );
});
