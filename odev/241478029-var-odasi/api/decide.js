// Vercel Serverless Function (Node.js, Web standardı imza): POST /api/decide
// GEMINI_API_KEY / OPENROUTER_API_KEY yalnızca Vercel ortam değişkenlerinde durur.
import { handleDecide } from '../src/handler.js';
import { loadCatalog } from '../src/catalog.js';
import { createLlmFromEnv } from '../src/llm.js';

const catalog = loadCatalog();
const llm = createLlmFromEnv(process.env);
const timeoutMs = Number(process.env.ROUTER_TIMEOUT_MS) || undefined;

export function POST(request) {
  return handleDecide(request, { catalog, llm, timeoutMs });
}

export function GET(request) {
  return handleDecide(request, { catalog, llm, timeoutMs });
}
