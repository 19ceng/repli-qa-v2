import { describe, expect, it } from "vitest";
import { fold } from "../src/core/text";
import { prefilter, tagHit } from "../src/core/prefilter";

describe("anahtar kelime katmanı", () => {
  it("Türkçe karakterleri katlar", () => expect(fold("Mülakatta ÇOK İyi Şöyle")).toBe(" mulakatta cok iyi soyle "));
  it("etiket kelime başından eşleşir (Türkçe ekler)", () => {
    expect(tagHit(fold("Mülakatta kendimi nasıl tanıtayım"), "mulakat")).toBe(true);
    expect(tagHit(fold("deneyimlerimi yazayım"), "deneyim")).toBe(true);
    expect(tagHit(fold("yemekte"), "ek")).toBe(false); // kelime ortası eşleşmez
  });
  it("güçlü eşleşme LLM'e gitmeden keyword katmanında çözülür", () => {
    const p = prefilter("CV'ye fotoğraf koymalı mıyım, vesikalık mı olmalı?");
    expect(p.kind).toBe("keyword");
    if (p.kind === "keyword") expect(p.clip_id).toBe("CV_FOTOGRAF_19");
  });
  it("alan dışı kelime ve kariyer etiketi yoksa fallback", () => expect(prefilter("Bana bir menemen tarifi ver").kind).toBe("fallback"));
});
