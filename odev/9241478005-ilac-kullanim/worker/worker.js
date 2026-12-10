import catalog from "../catalog.json" with { type: "json" };
import { routeQuery, createGeminiSelector } from "../src/router.js";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      ...CORS_HEADERS,
    },
  });
}

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    const url = new URL(request.url);

    if (url.pathname === "/api/health" || url.pathname === "/health") {
      return jsonResponse({
        ok: true,
        clips: catalog.length,
        llm_configured: Boolean(env.GEMINI_API_KEY),
        model: env.GEMINI_MODEL || "gemini-2.5-flash-lite",
      });
    }

    if ((url.pathname === "/api/route" || url.pathname === "/") && request.method === "POST") {
      let query = "";
      try {
        const body = await request.json();
        query = typeof body?.query === "string" ? body.query : "";
      } catch {
        query = "";
      }

      const timeoutMs = Number(env.ROUTER_TIMEOUT_MS || 2500);
      const model = env.GEMINI_MODEL || "gemini-2.5-flash-lite";
      const llmSelector = env.GEMINI_API_KEY
        ? createGeminiSelector({
            apiKey: env.GEMINI_API_KEY,
            model,
            timeoutMs,
          })
        : null;

      const decision = await routeQuery(query, catalog, {
        mode: "hybrid",
        llmSelector,
      });

      return jsonResponse(decision, 200);
    }

    return jsonResponse({ error: "Not found" }, 404);
  },
};
