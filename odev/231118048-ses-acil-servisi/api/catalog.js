import { catalog } from "../src/catalog.js";

/** Arayüze gereken alanlar; `check` yalnızca doğrulama aracı içindir. */
const clips = catalog.clips.map(({ check, ...c }) => c);

export function GET() {
  return Response.json({ fallback_id: catalog.fallback_id, clips }, { headers: { "Cache-Control": "public, max-age=300" } });
}
