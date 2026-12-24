import assert from "node:assert/strict";
import { test } from "node:test";
import { byId, FALLBACK_ID } from "../src/catalog.js";

const decide = async (...a) => (await import("../src/decide.js")).decide(...a);
/** Çağrı sayan sahte model. */
const sahte = (yanit) => {
  const f = async () => {
    f.cagri++;
    if (yanit instanceof Error) throw yanit;
    return yanit;
  };
  f.cagri = 0;
  return f;
};

test("boş girdi LLM'e gitmeden yedek klibe düşer", { todo: true }, async () => {
  for (const q of ["", "   ", "?!", null, undefined, 42]) {
    const llm = sahte({ clip_id: "POP_FILTRE_01", confidence: 1 });
    const d = await decide(q, { llm });
    assert.equal(d.clip_id, FALLBACK_ID);
    assert.equal(d.layer, "fallback");
    assert.equal(d.fallback, true);
    assert.equal(llm.cagri, 0);
  }
});
