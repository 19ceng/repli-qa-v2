import assert from "node:assert/strict";
import { test } from "node:test";
import { POST } from "../api/ask.js";
import { GET } from "../api/catalog.js";
import { byId, FALLBACK_ID } from "../src/catalog.js";

const sor = async (body) => {
  const r = await POST(new Request("http://x/api/ask", { method: "POST", body }));
  assert.equal(r.status, 200);
  return r.json();
};

test("API bozuk gövdede çökmez, yedek klibi döndürür", async () => {
  for (const b of ["", "{", "null", "[]", '{"query":{"a":1}}']) assert.equal((await sor(b)).clip_id, FALLBACK_ID);
});

test("API'nin döndürdüğü klip, arayüzün okuduğu katalogda bulunur", async () => {
  const { clips } = await GET().json();
  assert.equal(clips.length, byId.size);
  const d = await sor(JSON.stringify({ query: "p harfi patlıyor" }));
  const klip = clips.find((c) => c.clip_id === d.clip_id);
  assert.equal(klip.start_s, byId.get("POP_FILTRE_01").start_s);
});
