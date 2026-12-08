// Local entry point: `node src/main.mjs` serves the API and the catalog.
// Reads .env next to package.json unless ENV_FILE=none (used by tests so no real key is ever used).
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createAppServer } from './server.mjs';
import { createLlm } from './llm.mjs';

const root = new URL('../', import.meta.url);
const PLACEHOLDER = /^your_|^$/;

export function llmFromEnv(env, { onUsage } = {}) {
  // LLM_API_KEY is the generic name (Ollama Cloud etc.); OPENROUTER_API_KEY stays for OpenRouter setups.
  const apiKey = (env.LLM_API_KEY || env.OPENROUTER_API_KEY || '').trim();
  const baseUrl = (env.LLM_BASE_URL ?? '').trim();
  const hasKey = !PLACEHOLDER.test(apiKey);
  // A local server (Ollama on this machine) needs no key; a remote endpoint without a real key would
  // fail every call, so the model stays off and the keyword layer + fallback answer alone.
  const isLocal = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?(\/|$)/.test(baseUrl);
  if (!hasKey && !isLocal) return undefined;
  return createLlm({
    apiKey: hasKey ? apiKey : undefined,
    baseUrl: baseUrl || 'https://openrouter.ai/api/v1',
    model: env.LLM_MODEL || 'qwen/qwen3.7-flash',
    timeoutMs: Number(env.ROUTER_TIMEOUT_MS) || 2200,
    responseFormat: env.LLM_RESPONSE_FORMAT === 'json_object' ? 'json_object' : 'json_schema',
    onUsage,
  });
}

export function loadEnv() {
  const file = process.env.ENV_FILE ?? fileURLToPath(new URL('.env', root));
  if (file !== 'none' && existsSync(file)) process.loadEnvFile(file);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  loadEnv();
  const catalog = JSON.parse(readFileSync(new URL('catalog.json', root), 'utf8'));
  const llm = llmFromEnv(process.env);
  const server = createAppServer({ catalog, llm, publicDir: fileURLToPath(new URL('public/', root)) });
  const host = process.env.HOST || '127.0.0.1';
  server.listen(Number(process.env.PORT ?? 3000), host, () => {
    const { port } = server.address();
    console.log(`listening http://${host}:${port} model=${llm ? 'on' : 'off'}`);
  });
  const stop = () => server.close(() => process.exit(0));
  process.on('SIGTERM', stop);
  process.on('SIGINT', stop);
}
