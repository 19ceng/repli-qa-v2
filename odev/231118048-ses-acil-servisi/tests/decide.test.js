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

test("boş girdi LLM'e gitmeden yedek klibe düşer", async () => {
  for (const q of ["", "   ", "?!", null, undefined, 42]) {
    const llm = sahte({ clip_id: "POP_FILTRE_01", confidence: 1 });
    const d = await decide(q, { llm });
    assert.equal(d.clip_id, FALLBACK_ID);
    assert.equal(d.layer, "fallback");
    assert.equal(d.fallback, true);
    assert.equal(llm.cagri, 0);
  }
});

test("katalog dışı clip_id dönerse yedek klip devreye girer", { todo: true }, async () => {
  for (const clip_id of ["HACK_99", "", null, "__proto__"]) {
    const llm = sahte({ clip_id, confidence: 0.99 });
    const d = await decide("davulun tınısı garip", { llm });
    assert.equal(llm.cagri, 1);
    assert.equal(d.clip_id, FALLBACK_ID);
    assert.equal(d.layer, "fallback");
    assert.match(d.reason, /katalog dışı/);
  }
});

test("model katalogdan seçerse o klip oynar, düşük güvende yedek", { todo: true }, async () => {
  const d = await decide("davulun tınısı garip", { llm: sahte({ clip_id: "FAZ_TERS_01", confidence: 0.8 }) });
  assert.deepEqual([d.clip_id, d.layer, d.fallback, d.confidence], ["FAZ_TERS_01", "llm", false, 0.8]);
  const z = await decide("davulun tınısı garip", { llm: sahte({ clip_id: "FAZ_TERS_01", confidence: 0.3 }) });
  assert.deepEqual([z.clip_id, z.layer, z.fallback], [FALLBACK_ID, "fallback", true]);
});

test("model hata verirse ya da hiç yoksa sistem çökmez", { todo: true }, async () => {
  for (const llm of [sahte(new Error("Model 2000 ms içinde yanıt vermedi")), sahte(null), undefined]) {
    const d = await decide("davulun tınısı garip", { llm });
    assert.equal(d.clip_id, FALLBACK_ID);
    assert.equal(d.layer, "fallback");
  }
  assert.match((await decide("davulun tınısı garip", { llm: sahte(new Error("Model HTTP 429 döndürdü")) })).reason, /429/);
});
