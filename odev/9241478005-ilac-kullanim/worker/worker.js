import catalog from "../catalog.json";
import { routeQuery, createGeminiSelector, createOpenRouterSelector } from "../src/router.js";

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

function resolveSelector(env) {
  const timeoutMs = Number(env.ROUTER_TIMEOUT_MS || 2500);
  if (env.GEMINI_API_KEY) {
    return {
      provider: "gemini",
      model: env.GEMINI_MODEL || "gemini-flash-lite-latest",
      fn: createGeminiSelector({
        apiKey: env.GEMINI_API_KEY,
        model: env.GEMINI_MODEL || "gemini-flash-lite-latest",
        timeoutMs,
      }),
    };
  }
  if (env.OPENROUTER_API_KEY) {
    return {
      provider: "openrouter",
      model: env.OPENROUTER_MODEL || "qwen/qwen-2.5-7b-instruct:free",
      fn: createOpenRouterSelector({
        apiKey: env.OPENROUTER_API_KEY,
        model: env.OPENROUTER_MODEL || "qwen/qwen-2.5-7b-instruct:free",
        timeoutMs,
      }),
    };
  }
  return { provider: null, model: null, fn: null };
}

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    const url = new URL(request.url);
    const selector = resolveSelector(env);

    if (url.pathname === "/api/health" || url.pathname === "/health") {
      return jsonResponse({
        ok: true,
        clips: catalog.length,
        llm_configured: Boolean(selector.fn),
        provider: selector.provider,
        model: selector.model,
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

      const decision = await routeQuery(query, catalog, {
        mode: "hybrid",
        llmSelector: selector.fn,
      });

      return jsonResponse(decision, 200);
    }

    return jsonResponse({ error: "Not found" }, 404);
  },
};
