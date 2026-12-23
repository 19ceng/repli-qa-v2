// Vercel function: POST /api/route. The model key comes from the project's environment variables.
import catalog from '../catalog.json' with { type: 'json' };
import { llmFromEnv } from '../src/main.mjs';
import { createRouteHandler } from '../src/vercel.mjs';

const handler = createRouteHandler({ catalog, llm: llmFromEnv(process.env) });

export const POST = handler;
export const GET = handler;
