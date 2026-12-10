import { describe, expect, it } from "vitest";
import catalog from "../catalog.json";

const clips = catalog.clips as any[];

describe("catalog.json", () => {
  it("en az 20 klip + 1 yedek klip", () => {
    expect(clips.filter((c) => c.role !== "fallback").length).toBeGreaterThanOrEqual(20);
    expect(clips.filter((c) => c.role === "fallback").map((c) => c.clip_id)).toEqual(["FALLBACK"]);
  });
  it("her klip 10–60 sn, zorunlu alanlar dolu, kimlikler benzersiz", () => {
    const ids = new Set<string>();
    for (const c of clips) {
      expect(c.end_s - c.start_s, c.clip_id).toBeGreaterThanOrEqual(10);
      expect(c.end_s - c.start_s, c.clip_id).toBeLessThanOrEqual(60);
      for (const k of ["clip_id", "source_url", "title", "transcript"]) expect(c[k], `${c.clip_id}.${k}`).toBeTruthy();
      expect(Array.isArray(c.tags) && c.tags.length > 0).toBe(true);
      expect(c.source_url).toMatch(/^https:\/\/www\.youtube\.com\/watch\?v=[\w-]{11}/);
      expect(ids.has(c.clip_id)).toBe(false); ids.add(c.clip_id);
    }
  });
});
