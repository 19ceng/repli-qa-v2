import { decide } from "../src/decide.js";
import { ortamdan } from "../src/llm.js";

const llm = ortamdan();

/** Vercel fonksiyonu; yerelde src/server.js aynı fonksiyonu çağırır. */
export async function POST(request) {
  const govde = await request.json().catch(() => null);
  return Response.json(await decide(govde?.query, { llm }), { headers: { "Cache-Control": "no-store" } });
}
