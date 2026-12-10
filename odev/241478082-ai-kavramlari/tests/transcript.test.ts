import { describe, it, expect } from "vitest";
import catalogData from "../catalog.json";
import { activeSegmentIndex } from "../src/engine/segments";

type Seg = { t: number; text: string; text_tr?: string };
type Row = {
  clip_id: string;
  start_s: number;
  end_s: number;
  language?: string;
  video_summary_tr?: string;
  segments?: Seg[];
};
const rows = catalogData as Row[];

describe("katalog: dil, video özeti ve transkript segmentleri", () => {
  it("her kayıtta language, video_summary_tr ve segments alanı bulunur", () => {
    for (const r of rows) {
      expect(["tr", "en"], `${r.clip_id}.language`).toContain(r.language);
      expect(typeof r.video_summary_tr, `${r.clip_id}.video_summary_tr`).toBe("string");
      expect(r.video_summary_tr!.length, `${r.clip_id} özet boş`).toBeGreaterThan(20);
      expect(Array.isArray(r.segments), `${r.clip_id}.segments`).toBe(true);
    }
  });

  it("her segmentin t değeri start_s ile end_s arasındadır ve zamana göre sıralıdır", () => {
    for (const r of rows) {
      const segs = r.segments ?? [];
      segs.forEach((s, i) => {
        expect(s.t, `${r.clip_id}[${i}] aralık dışı`).toBeGreaterThanOrEqual(r.start_s);
        expect(s.t, `${r.clip_id}[${i}] aralık dışı`).toBeLessThanOrEqual(r.end_s);
        if (i > 0) expect(s.t, `${r.clip_id}[${i}] sırasız`).toBeGreaterThanOrEqual(segs[i - 1].t);
      });
    }
  });

  it("language 'en' olan kayıtlarda her segmentin text_tr alanı doludur", () => {
    for (const r of rows.filter((x) => x.language === "en")) {
      for (const [i, s] of (r.segments ?? []).entries()) {
        expect(s.text_tr?.trim().length ?? 0, `${r.clip_id}[${i}].text_tr`).toBeGreaterThan(0);
      }
    }
  });
});

describe("activeSegmentIndex", () => {
  const segs = [{ t: 10, text: "a" }, { t: 15, text: "b" }, { t: 22, text: "c" }];

  it("boş listede -1 döner", () => {
    expect(activeSegmentIndex([], 12)).toBe(-1);
  });
  it("ilk segmentten önce -1 döner", () => {
    expect(activeSegmentIndex(segs, 9.9)).toBe(-1);
  });
  it("tam sınırda o segmenti seçer", () => {
    expect(activeSegmentIndex(segs, 10)).toBe(0);
    expect(activeSegmentIndex(segs, 15)).toBe(1);
  });
  it("iki segment arasında öncekini seçer", () => {
    expect(activeSegmentIndex(segs, 21.9)).toBe(1);
  });
  it("son segmentten sonra sonuncuyu seçer", () => {
    expect(activeSegmentIndex(segs, 999)).toBe(2);
  });
});
